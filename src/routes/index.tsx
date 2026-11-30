import { createFileRoute } from "@tanstack/react-router";
import { Dashboard } from "@/components/nps/Dashboard";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Ellyra Health — NPS Tracker & Sentiment Intelligence" },
      {
        name: "description",
        content:
          "Medical AI NPS command centre: trust KPIs, aspect sentiment, safety escalation and closed-loop patient feedback operations.",
      },
      { property: "og:title", content: "Ellyra Health — NPS & Sentiment Intelligence" },
      {
        property: "og:description",
        content:
          "Track anxiety reduction, clinical comprehension, hallucination flags and closed-loop patient feedback routing.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Dashboard,
});
