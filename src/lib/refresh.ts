import "server-only";
import { after } from "next/server";
import { purgePublicPages } from "./cdn";

// The server runs two app containers (deploy/docker-compose.yml), each with its
// own page cache. A dashboard save only clears the one that handled it; the other
// kept old pages, which Cloudflare then stored again: 10–15 min until an edit
// showed everywhere (seen 2 Jan 2027).
const CONTAINERS = ["http://app1:3000", "http://app2:3000"];
const PAGES = ["/", "/ebooks", "/combos", "/printed", "/my-books", "/sitemap.xml"];

async function refreshContainer(origin: string): Promise<void> {
  try {
    const res = await fetch(`${origin}/api/internal/refresh`, {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.CRON_SECRET ?? ""}` },
      cache: "no-store",
      signal: AbortSignal.timeout(4_000),
    });
    if (!res.ok) console.error("[refresh]", origin, res.status);
  } catch (error) {
    console.error("[refresh]", origin, error instanceof Error ? error.message : error);
  }
}

/**
 * After a book is saved: clear the saved pages in both containers, then in
 * Cloudflare. Never throws — at worst the pages follow by themselves (≤ 15 min).
 */
export async function refreshPublicPages(): Promise<void> {
  if (process.env.NODE_ENV === "production") await Promise.all(CONTAINERS.map(refreshContainer));
  await purgePublicPages(PAGES);
  // Again a moment later: a visit during the save may have put an old page back.
  after(async () => {
    await new Promise((resolve) => setTimeout(resolve, 5_000));
    await purgePublicPages(PAGES);
  });
}
