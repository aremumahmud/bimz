import { defineCloudflareConfig } from "@opennextjs/cloudflare";
import r2IncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/r2-incremental-cache";
import { withRegionalCache } from "@opennextjs/cloudflare/overrides/incremental-cache/regional-cache";
import d1NextTagCache from "@opennextjs/cloudflare/overrides/tag-cache/d1-next-tag-cache";
import memoryQueue from "@opennextjs/cloudflare/overrides/queue/memory-queue";

/* Page cache (see docs/CAPACITY_REPORT.md). Prebuilt and ISR pages are stored in
   R2 (bucket bimz-next-cache) with a per-colo Cache API layer in front, so they
   aren't re-rendered on every visit. revalidateTag (admin product edits) is
   tracked in D1 (bimz-next-tag-cache). The in-memory queue runs ISR refreshes
   in the background; a Durable Object queue would block preview URLs (staging). */
export default defineCloudflareConfig({
  incrementalCache: withRegionalCache(r2IncrementalCache, { mode: "long-lived" }),
  tagCache: d1NextTagCache,
  queue: memoryQueue,
});
