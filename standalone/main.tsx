// Entry point for the single-file standalone build (`npm run build:standalone`).
// Renders the same dashboard as the `/` route, without the TanStack Start server or router.
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@/styles.css";
import { Dashboard } from "@/components/nps/Dashboard";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Dashboard />
  </StrictMode>,
);
