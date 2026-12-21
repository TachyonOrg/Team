// Pushes the built home page (dist/index.html) into a WordPress page as a
// Custom HTML block. Images keep being served from Cloudflare Pages.
//
// Env:
//   WP_URL            e.g. https://www.tachyonts.com
//   WP_USER           WordPress username that owns the application password
//   WP_APP_PASSWORD   WordPress application password
//   WP_TEAM_PAGE_ID   numeric ID of the page to update
//   ASSET_BASE_URL    e.g. https://team.pages.dev (where /_astro/* is hosted)
//   DRY_RUN=1         print the content instead of sending it
import { readFile } from "node:fs/promises";

const need = (k) => {
  const v = process.env[k];
  if (!v) throw new Error(`Missing env var ${k}`);
  return v;
};

const dry = process.env.DRY_RUN === "1";
const assetBase = need("ASSET_BASE_URL").replace(/\/$/, "");
const html = await readFile(new URL("../dist/index.html", import.meta.url), "utf8");

const style = [...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)]
  .map((m) => m[1])
  // Drop the page-level body rule so we don't restyle the WordPress theme.
  .join("\n")
  .replace(/(?<=^|\})(?:html\.dark )?body\{[^}]*\}/g, "");

// Only the founder section and the team grid; the theme supplies the page
// container and title.
const main = html.match(/<body[^>]*>([\s\S]*)<\/body>/)[1];
const founder = main.match(/<section class="founder"[\s\S]*?<\/section>/)?.[0];
const grid = main.match(/<ul class="grid"[\s\S]*?<\/ul>/)?.[0];
if (!founder || !grid) throw new Error("Could not find .founder section or .grid list in dist/index.html");

const body = `${founder}\n${grid}`
  .replace(/(src|srcset)="([^"]*)"/g, (_, attr, val) =>
    `${attr}="${val.replace(/(^|,\s*)\/_astro\//g, `$1${assetBase}/_astro/`)}"`,
  );

const content = `<!-- wp:html -->\n<style>${style}</style>\n${body}\n<!-- /wp:html -->`;

if (dry) {
  console.log(content);
  process.exit(0);
}

const wp = need("WP_URL").replace(/\/$/, "");
const auth = Buffer.from(`${need("WP_USER")}:${need("WP_APP_PASSWORD")}`).toString("base64");
const res = await fetch(`${wp}/wp-json/wp/v2/pages/${need("WP_TEAM_PAGE_ID")}`, {
  method: "POST",
  headers: { Authorization: `Basic ${auth}`, "Content-Type": "application/json" },
  body: JSON.stringify({ content }),
});
if (!res.ok) {
  console.error(res.status, await res.text());
  process.exit(1);
}
const page = await res.json();
console.log(`Updated ${page.link} (${content.length} bytes)`);
