import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/approve")({
  head: () => ({
    meta: [
      { title: "Render approvals — Bimz Live Builder studio" },
      {
        name: "description",
        content:
          "Studio view: every AI-rendered preview the builder has produced, with an approve or pending decision on each one.",
      },
      { property: "og:title", content: "Render approvals — Bimz Live Builder studio" },
      {
        property: "og:description",
        content: "Approve the renders customers see before any combination is presented as final.",
      },
    ],
  }),
  component: ApprovePage,
});

interface RenderRow {
  id: string;
  key: string;
  image_url: string;
  approved: boolean;
  created_at: string;
}

function labelFor(key: string): string[] {
  const [tone, texture, length, colour, highlights] = key.split("|");
  return [
    `${texture ?? ""} · ${length ?? ""}"`,
    `${colour ?? ""}${highlights && highlights !== "None" ? ` · ${highlights}` : ""}`,
    `${tone ?? ""} skin tone`,
  ];
}

function ApprovePage() {
  const [rows, setRows] = useState<RenderRow[] | null>(null);

  useEffect(() => {
    let live = true;
    (async () => {
      const { data, error } = await supabase
        .from("renders")
        .select("id, key, image_url, approved, created_at")
        .order("created_at", { ascending: false });
      if (!live) return;
      if (error) {
        toast.error("Couldn't load the renders just now.");
        setRows([]);
        return;
      }
      setRows(data as RenderRow[]);
    })();
    return () => {
      live = false;
    };
  }, []);

  const decide = async (row: RenderRow, approved: boolean) => {
    setRows((prev) => prev?.map((r) => (r.id === row.id ? { ...r, approved } : r)) ?? prev);
    const { error } = await supabase.from("renders").update({ approved }).eq("id", row.id);
    if (error) {
      toast.error("That didn't save — please try again.");
      setRows((prev) =>
        prev?.map((r) => (r.id === row.id ? { ...r, approved: row.approved } : r)) ?? prev,
      );
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-5 pb-24">
      <div className="py-10">
        <p className="text-[11px] tracking-[0.24em] text-muted-foreground">STUDIO</p>
        <h1 className="mt-2 text-4xl">Render approvals</h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted-foreground">
          Every combination the builder has rendered so far. Customers see an approved render marked
          as approved by Bimz; anything still pending is shown to them as awaiting your approval.
        </p>
      </div>

      {rows === null ? (
        <p className="text-sm text-muted-foreground">Loading renders…</p>
      ) : rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No renders yet. Open the builder and change a few choices — each new combination appears
          here for your decision.
        </p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {rows.map((row) => {
            const [line1, line2, line3] = labelFor(row.key);
            return (
              <div key={row.id} className="card-bimz overflow-hidden">
                <div className="aspect-[4/5] w-full overflow-hidden bg-lavender/50">
                  <img
                    src={row.image_url}
                    alt={row.key}
                    loading="lazy"
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="p-4">
                  <p className="text-sm">{line1}</p>
                  <p className="text-xs text-muted-foreground">{line2}</p>
                  <p className="mt-1 text-[11px] text-deep-purple">{line3}</p>
                  <div className="mt-3 flex gap-2">
                    <Button
                      size="sm"
                      variant={row.approved ? "default" : "outline"}
                      className="flex-1 rounded-[3px] text-xs"
                      onClick={() => decide(row, true)}
                    >
                      {row.approved ? "approved" : "approve"}
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className={`flex-1 rounded-[3px] text-xs ${
                        row.approved ? "" : "border-status-pending text-status-pending"
                      }`}
                      onClick={() => decide(row, false)}
                    >
                      {row.approved ? "reject" : "pending"}
                    </Button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
