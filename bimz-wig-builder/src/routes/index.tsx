import { createFileRoute } from "@tanstack/react-router";

import { Builder } from "@/components/bimz/Builder";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Bimz Live Builder — Design your custom wig | Bimz Hair" },
      {
        name: "description",
        content:
          "Build a custom human-hair wig with Bimz Hair in Frisco, Texas. Choose texture, length, colour, highlights, base and cap — then send your build to the studio.",
      },
      { property: "og:title", content: "Bimz Live Builder — Design your custom wig" },
      {
        property: "og:description",
        content:
          "Start from our house base unit and add your choices, one step at a time. Confidence looks good on you.",
      },
    ],
  }),
  component: BuilderPage,
});

function BuilderPage() {
  return <Builder />;
}
