// Two team_member documents for the smoke test of the About page's Prismic
// path (tests/smoke/team.spec.ts), served only by `vite dev` at
// /about?team-fixture. The prerendered site never reads it: the load function
// checks `import.meta.env.DEV` first, which is false in a production build.
import type { TeamMemberDocument } from "../../prismicio-types";

export const TEAM_FIXTURE = [
  {
    data: {
      name: "Jon Hood",
      job_title: "CEO",
      headshot: {},
      bio: [{ type: "paragraph", text: "Fixture bio for Jon Hood.", spans: [] }],
      linkedin: { link_type: "Web", url: "https://www.linkedin.com/in/fixture-jon-hood" },
      order: null,
    },
  },
  {
    data: {
      name: "Fixture New Hire",
      job_title: "Government Accounts Coordinator",
      headshot: {
        url: "https://images.prismic.io/msot/fixture.svg?fixture=headshot",
        alt: null,
        copyright: null,
        dimensions: { width: 800, height: 800 },
        id: "headshot",
        edit: { x: 0, y: 0, zoom: 1, background: "transparent" },
      },
      bio: [],
      linkedin: { link_type: "Any" },
      order: 1,
    },
  },
] as unknown as TeamMemberDocument[];
