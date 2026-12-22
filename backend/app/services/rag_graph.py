"""The RAG pipeline as a LangGraph state machine.

    START -> condense -> retrieve -> grade -> generate -> END

* condense : rewrites a follow-up question into a standalone search query (uses chat history)
* retrieve : semantic search in the bot's own Chroma collection
* grade    : drops weak matches (similarity threshold) and builds the citation list
* generate : streams the grounded answer token-by-token through LangGraph's custom stream

Every run is traced in LangSmith when LANGSMITH_TRACING=true.
"""
import asyncio
from typing import TypedDict

from langchain_core.messages import AIMessage, HumanMessage, SystemMessage
from langgraph.config import get_stream_writer
from langgraph.graph import END, START, StateGraph

from ..config import get_settings
from . import vectorstore
from .embeddings import get_embedding_function
from .llm import get_chat_model, model_candidates, resolve_provider

MIN_SCORE = 0.15        # for the MiniLM model
MIN_SCORE_HASH = 0.05   # the offline hash embedder produces lower similarities

DEFAULT_SYSTEM = (
    "You are {bot_name}, a friendly and precise AI assistant for a company. "
    "Answer ONLY using the CONTEXT from the company's documents. "
    "If the answer is not in the context, say you don't have that information and suggest contacting the team. "
    "Be concise, use markdown (short paragraphs, bullet lists, **bold** for key facts). Never invent facts."
)


class RAGState(TypedDict, total=False):
    bot: dict            # {id, name, provider, model, system_prompt}
    question: str
    history: list[dict]  # [{role, content}]
    query: str
    docs: list[dict]
    sources: list[dict]
    answer: str
    provider_used: str


async def condense(state: RAGState) -> RAGState:
    history = state.get("history") or []
    question = state["question"]
    bot = state["bot"]
    llm = get_chat_model(resolve_provider(bot.get("provider")), bot.get("model", ""), temperature=0)
    if not history or llm is None:
        return {"query": question}
    convo = "\n".join(f"{m['role']}: {m['content'][:500]}" for m in history[-6:])
    prompt = (
        "Rewrite the user's last question as a standalone search query, using the conversation for context. "
        "Return ONLY the query.\n\n"
        f"Conversation:\n{convo}\n\nLast question: {question}\nStandalone query:"
    )
    try:
        res = await llm.ainvoke([HumanMessage(prompt)])
        q = (res.content or "").strip().strip('"')
        return {"query": q or question}
    except Exception:
        return {"query": question}


async def retrieve(state: RAGState) -> RAGState:
    k = get_settings().top_k
    docs = await asyncio.to_thread(vectorstore.search, state["bot"]["id"], state["query"], k)
    return {"docs": docs}


async def grade(state: RAGState) -> RAGState:
    threshold = MIN_SCORE_HASH if getattr(get_embedding_function(), "is_fallback", False) else MIN_SCORE
    docs = [d for d in state.get("docs", []) if d["score"] >= threshold]
    seen, sources = set(), []
    for d in docs:
        if d["doc_id"] not in seen:
            seen.add(d["doc_id"])
            sources.append({"filename": d["filename"], "doc_id": d["doc_id"], "score": d["score"],
                            "snippet": d["text"][:220]})
    return {"docs": docs, "sources": sources}


def _offline_answer(state: RAGState) -> str:
    docs = state.get("docs", [])
    if not docs:
        return ("I couldn't find anything about that in my knowledge base yet. "
                "Try rephrasing, or contact the team directly.")
    parts = ["Here's what I found in the knowledge base:\n"]
    for d in docs[:3]:
        snippet = d["text"].strip().replace("\n", " ")
        parts.append(f"- **{d['filename']}**: {snippet[:350]}{'…' if len(snippet) > 350 else ''}")
    parts.append("\n_(Offline mode – add a Groq, Gemini or Hugging Face key for full AI answers.)_")
    return "\n".join(parts)


async def generate(state: RAGState) -> RAGState:
    writer = get_stream_writer()
    bot = state["bot"]
    provider = resolve_provider(bot.get("provider"))
    llm = get_chat_model(provider, bot.get("model", ""))

    if llm is None:  # offline extractive mode – stream it word by word for the same UX
        answer = _offline_answer(state)
        for word in answer.split(" "):
            writer({"type": "token", "text": word + " "})
            await asyncio.sleep(0.012)
        return {"answer": answer, "provider_used": "offline"}

    context = "\n\n---\n\n".join(f"[{d['filename']}]\n{d['text']}" for d in state.get("docs", []))
    system = (bot.get("system_prompt") or DEFAULT_SYSTEM).replace("{bot_name}", bot.get("name", "Assistant"))
    messages = [SystemMessage(f"{system}\n\nCONTEXT:\n{context or '(no relevant documents found)'}")]
    for m in (state.get("history") or [])[-8:]:
        messages.append(HumanMessage(m["content"]) if m["role"] == "user" else AIMessage(m["content"]))
    messages.append(HumanMessage(state["question"]))

    answer, last_error = "", None
    for model_name in model_candidates(provider, bot.get("model", "")):
        llm = get_chat_model(provider, model_name)
        try:
            async for chunk in llm.astream(messages):
                if chunk.content:
                    answer += chunk.content
                    writer({"type": "token", "text": chunk.content})
            return {"answer": answer, "provider_used": f"{provider} · {model_name}"}
        except Exception as exc:
            last_error = exc
            if answer:  # failed mid-answer: keep what we have, don't restart
                break
            # nothing streamed yet -> silently try the next model

    msg = f"\n\n⚠️ The AI provider returned an error ({type(last_error).__name__}). Showing search results instead.\n\n"
    fallback = msg + _offline_answer(state)
    writer({"type": "token", "text": fallback})
    answer += fallback
    return {"answer": answer, "provider_used": provider}


def build_graph():
    g = StateGraph(RAGState)
    g.add_node("condense", condense)
    g.add_node("retrieve", retrieve)
    g.add_node("grade", grade)
    g.add_node("generate", generate)
    g.add_edge(START, "condense")
    g.add_edge("condense", "retrieve")
    g.add_edge("retrieve", "grade")
    g.add_edge("grade", "generate")
    g.add_edge("generate", END)
    return g.compile()


rag_graph = build_graph()


async def run_rag_stream(bot: dict, question: str, history: list[dict]):
    """Async generator yielding ("token", str) events and finally ("final", state)."""
    final: dict = {}
    async for mode, payload in rag_graph.astream(
        {"bot": bot, "question": question, "history": history},
        stream_mode=["custom", "values"],
        config={"run_name": f"rag:{bot.get('name')}", "tags": ["knowledgebot", f"bot:{bot['id']}"],
                "metadata": {"bot_id": bot["id"]}},
    ):
        if mode == "custom" and payload.get("type") == "token":
            yield "token", payload["text"]
        elif mode == "values":
            final = payload
    yield "final", final
