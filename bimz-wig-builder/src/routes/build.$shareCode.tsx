import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";

import { Builder } from "@/components/bimz/Builder";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { defaultSelections, type Selections } from "@/lib/build";

export const Route = createFileRoute("/build/$shareCode")({
  head: () => ({
    meta: [
      { title: "Open a saved build — Bimz Live Builder" },
      {
        name: "description",
        content: "Reopen a saved Bimz Hair wig build with your share code and keep designing.",
      },
      { property: "og:title", content: "Open a saved build — Bimz Live Builder" },
      {
        property: "og:description",
        content: "Pick up your custom wig exactly where you left it.",
      },
    ],
  }),
  component: SavedBuildPage,
});

function SavedBuildPage() {
  const { shareCode } = Route.useParams();
  const [state, setState] = useState<"loading" | "missing" | "ready">("loading");
  const [selections, setSelections] = useState<Selections | null>(null);

  useEffect(() => {
    let active = true;
    void (async () => {
      const { data } = await supabase
        .from("builds")
        .select("selections")
        .eq("share_code", shareCode.toUpperCase())
        .maybeSingle();
      if (!active) return;
      if (!data) {
        setState("missing");
        return;
      }
      setSelections({ ...defaultSelections, ...(data.selections as unknown as Selections) });
      setState("ready");
    })();
    return () => {
      active = false;
    };
  }, [shareCode]);

  if (state === "loading") {
    return <p className="px-5 py-24 text-center text-sm text-muted-foreground">Opening your build…</p>;
  }

  if (state === "missing" || !selections) {
    return (
      <div className="mx-auto max-w-2xl px-5 py-24 text-center">
        <h1 className="text-3xl">We couldn't find that build</h1>
        <p className="mt-3 text-sm text-muted-foreground">
          Check the code — it looks like BIMZ-4K7Q — or start a fresh one.
        </p>
        <Link to="/" className="mt-6 inline-block">
          <Button className="rounded-[3px]">Start a new build</Button>
        </Link>
      </div>
    );
  }

  return <Builder initial={selections} />;
}
