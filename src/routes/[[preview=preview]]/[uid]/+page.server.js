import { error } from "@sveltejs/kit";
import { asText } from "@prismicio/client";

import { createClient } from "$lib/prismicio";
import { CODE_BUILT_UIDS, OTHER_ROUTE_SEGMENTS } from "$lib/code-routes";

export async function load({ params, fetch, cookies }) {
  const client = createClient({ fetch, cookies });

  // `vite dev` alone can serve a fixture page, for the smoke test, behind a cookie.
  const page =
    import.meta.env.DEV && cookies.get("msot-uid-fixture")
      ? (await import("$lib/uid-fixture")).UID_FIXTURE
      : await client.getByUID("page", params.uid).catch(() => null);

  if (!page) throw error(404, "Page not found");

  return {
    page,
    title: asText(page.data.title),
    meta_description: page.data.meta_description,
    meta_title: page.data.meta_title,
    meta_image: page.data.meta_image?.url ?? null,
  };
}

// UIDs another route owns: a page built in code, or an address that is not a
// page (/health, /sitemap.xml, …), or the start of one (/api, /dev). Emitting an
// address another route answers would fail the build (#142, #149).
const RESERVED_UIDS = [...CODE_BUILT_UIDS, ...OTHER_ROUTE_SEGMENTS];

// Retired page uids: still present as Prismic docs but no longer public. Excluded
// from prerendering so no dead/empty page ships; `/rep-login` is 301'd to the
// homepage by netlify.toml and dropped from the sitemap.
const RETIRED_UIDS = ["rep-login"];

export async function entries() {
  const client = createClient();

  const pages = await client.getAllByType("page");

  return pages
    .filter((page) => !RESERVED_UIDS.includes(page.uid) && !RETIRED_UIDS.includes(page.uid))
    .map((page) => ({ uid: page.uid }));
}
