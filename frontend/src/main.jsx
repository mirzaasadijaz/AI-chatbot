import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { Toaster } from "sonner";
import App from "./App";
import { AuthProvider } from "./auth";
import "./styles.css";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <App />
        <Toaster theme="dark" position="bottom-right" richColors toastOptions={{ style: { background: "#16132a", border: "1px solid rgba(255,255,255,.1)" } }} />
      </AuthProvider>
    </BrowserRouter>
  </React.StrictMode>
);
