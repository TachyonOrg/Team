# Tachyon Team Page

The team page for [Tachyon](https://www.tachyonts.com/team/). It is an Astro
site, built into one static page, that is deployed in two places:

- **Cloudflare Pages** (project `team`) hosts the page and, more importantly,
  the optimized team photos (`/_astro/*.webp`).
- **WordPress** shows the page at `https://www.tachyonts.com/team/`. On each
  deploy, CI copies the founder section and the member grid into that page as
  a Custom HTML block. Images still load from Cloudflare.

`https://team.tachyonts.com/` redirects (301) to `https://www.tachyonts.com/team/`
with a Cloudflare Single Redirect rule that matches only `/`, so image paths
on that host keep working.

## Development

```bash
pnpm install
pnpm dev        # http://localhost:4321
pnpm build      # outputs to dist/
```

To preview dark mode, which the WordPress site enables with `<html class="dark">`,
run `document.documentElement.classList.toggle("dark")` in the browser console.

## Editing the team

- Members live in [src/data/team.json](src/data/team.json): one `founder` and
  a `members` array, in display order.
- Add a photo to `src/assets/images/` as a 422x495 `.webp` and reference it
  with `pathToPhoto: "images/<file>.webp"`. The build fails if the file is
  missing.
- Cards are in [src/components/TeamCard.astro](src/components/TeamCard.astro)
  and the grid is in [src/components/TeamGrid.astro](src/components/TeamGrid.astro).
  Light and dark styles sit together in `TeamCard.astro`.

## Deployment

[.github/workflows/deploy.yml](.github/workflows/deploy.yml) runs on pushes to
`main` and on pull requests:

1. Build with pnpm.
2. Deploy `dist/` to Cloudflare Pages with `wrangler pages deploy`. Pull
   requests get a preview branch deployment.
3. On pushes to `main` only, run
   [scripts/sync-wordpress.mjs](scripts/sync-wordpress.mjs) to update WordPress.

### How the WordPress sync works

The script reads `dist/index.html` and extracts the `<style>` block, the
`<section class="founder">` and the `<ul class="grid">`. It leaves out the
`<main class="container">` wrapper, the `<h1>`, and any `body{}` rules, because
the WordPress theme supplies its own container, title and page styles.
It rewrites `/_astro/` image URLs to `ASSET_BASE_URL`, wraps everything in a
`<!-- wp:html -->` block, and sends it to the WordPress REST API
(`POST /wp-json/wp/v2/pages/<id>`).

Try it locally without sending anything:

```bash
pnpm build
DRY_RUN=1 ASSET_BASE_URL=https://team-bf1.pages.dev node scripts/sync-wordpress.mjs
```

### Configuration (GitHub Actions)

| Name | Kind | Purpose |
|---|---|---|
| `CLOUDFLARE_API_TOKEN` | secret | Pages deploy |
| `CLOUDFLARE_ACCOUNT_ID` | secret | Pages deploy |
| `WP_USER` | secret | WordPress user that owns the application password |
| `WP_APP_PASSWORD` | secret | WordPress Application Password (Users > Profile) |
| `WP_TEAM_PAGE_ID` | secret | ID of the WordPress page to update |
| `ASSET_BASE_URL` | variable | Public origin serving `/_astro/*`, no trailing slash |

The WordPress user needs permission to edit pages and the `unfiltered_html`
capability, or WordPress strips the `<style>` tag.

## Notes

- Don't edit the WordPress page by hand; the next deploy overwrites its content.
- Some generated selectors are unscoped (`figcaption`, `li`), so they can
  affect other elements inside that WordPress page.
