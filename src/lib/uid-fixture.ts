// A `page` document with one RichText slice, for the smoke test of the `[uid]`
// catch-all (tests/smoke/uid-page.spec.ts), served only by `vite dev` to a
// request carrying the `msot-uid-fixture` cookie. No live `page` document has a
// slice, so nothing else renders SliceZone or the RichText slice (#125).
import type { PageDocument } from "../../prismicio-types";

export const UID_FIXTURE = {
  type: "page",
  uid: "fixture-page",
  data: {
    title: [{ type: "heading1", text: "Fixture title", spans: [] }],
    meta_title: null,
    meta_description: null,
    meta_image: {},
    slices: [
      {
        id: "rich_text$fixture",
        slice_type: "rich_text",
        slice_label: null,
        variation: "default",
        version: "initial",
        items: [],
        primary: {
          content: [
            { type: "heading2", text: "Fixture slice heading", spans: [] },
            {
              type: "paragraph",
              text: "Fixture bold, linked and code words.",
              spans: [
                { type: "strong", start: 8, end: 12 },
                {
                  type: "hyperlink",
                  start: 14,
                  end: 20,
                  data: { link_type: "Web", url: "https://example.com/fixture" },
                },
                { type: "label", start: 25, end: 29, data: { label: "codespan" } },
              ],
            },
            { type: "list-item", text: "Fixture bullet", spans: [] },
          ],
        },
      },
    ],
  },
} as unknown as PageDocument;
