import { AnimatePresence } from "framer-motion";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { useAuth } from "./auth";
import AppShell from "./components/AppShell";
import Aurora from "./components/Aurora";
import Admin from "./pages/Admin";
import Auth from "./pages/Auth";
import BotPage from "./pages/BotPage";
import Dashboard from "./pages/Dashboard";
import Landing from "./pages/Landing";

function Protected({ children, admin }) {
  const { user, loading } = useAuth();
  if (loading) return <div style={{ display: "grid", placeItems: "center", height: "100vh" }}><div className="skeleton" style={{ width: 60, height: 60, borderRadius: 18 }} /></div>;
  if (!user) return <Navigate to="/login" replace />;
  if (admin && !user.is_admin) return <Navigate to="/app" replace />;
  return children;
}

export default function App() {
  const location = useLocation();
  const { user } = useAuth();
  return (
    <>
      <Aurora />
      <AnimatePresence mode="wait">
        <Routes location={location} key={location.pathname.split("/")[1]}>
          <Route path="/" element={<Landing />} />
          <Route path="/login" element={user ? <Navigate to="/app" /> : <Auth mode="login" />} />
          <Route path="/register" element={user ? <Navigate to="/app" /> : <Auth mode="register" />} />
          <Route path="/app" element={<Protected><AppShell /></Protected>}>
            <Route index element={<Dashboard />} />
            <Route path="bots/:id" element={<BotPage />} />
            <Route path="admin" element={<Protected admin><Admin /></Protected>} />
          </Route>
          <Route path="*" element={<Navigate to="/" />} />
        </Routes>
      </AnimatePresence>
    </>
  );
}
