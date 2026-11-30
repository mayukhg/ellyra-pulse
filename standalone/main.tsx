// Entry point for the single-file standalone build (`npm run build:standalone`).
// Renders the same dashboard as the `/` route, without the TanStack Start server or router.
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { FlaskConical } from "lucide-react";
import "@/styles.css";
import { Dashboard } from "@/components/nps/Dashboard";

function SyntheticDataBanner() {
  return (
    <div
      role="note"
      className="sticky top-0 z-50 border-b border-passive/35 bg-passive/15 text-passive backdrop-blur"
    >
      <div className="mx-auto flex max-w-[1400px] items-start gap-2 px-6 py-2 text-xs font-medium">
        <FlaskConical className="mt-px size-3.5 shrink-0" aria-hidden />
        <p>
          Synthetic data — every patient, verbatim, score and escalation here is generated for
          demonstration. None of it describes real people or real Ellyra Health performance.
        </p>
      </div>
    </div>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <SyntheticDataBanner />
    <Dashboard />
  </StrictMode>,
);
