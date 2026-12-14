# 1000 Years of Cryers

A static family archive of Jack Cryer's dad's side (Scott Cryer's line), built from a GEDCOM. Living relatives are shown as the site's privacy rules decide (see `scripts/build_data.py`).

Live site: https://1000-years-of-cryers.pages.dev (Cloudflare Pages project `1000-years-of-cryers`).

## Two ways to build

**1. Site only (what CI does).** Uses the generated JSON already committed in `public/data/`. No GEDCOM needed.

```bash
npm ci
npm run build:site      # vite build -> dist/
npm run preview
npm run dev
```

**2. Regenerate the data from the GEDCOM.** Needs the raw GEDCOM, which is **not in git** (living people's details; `*.ged` is gitignored).

| What | Path | Read by |
|---|---|---|
| Cryer GEDCOM (dad's side), `CRYER.ged` stored at `/workspace/uploads/CRYER.ged` on the AI box and on Jack's Mac | `source/cryer.ged` | `scripts/build_data.py`, `scripts/wiki_summaries.py` |
| Same file (override with env var `CRYER_GED`, default `source/cryer.ged`) | `source/cryer.ged` | `scripts/places_family.py` |

```bash
mkdir -p source && cp /path/to/CRYER.ged source/cryer.ged
npm ci
npm run build           # python3 scripts/build_data.py && vite build
python3 scripts/places_family.py   # Family Places page: public/data/places-family.json (run after build_data.py)
```

Scripts:

- `scripts/build_data.py`: GEDCOM parsing, privacy rules, person shards, map centuries, fan, generations, line, history, calendar, etc. Writes `public/data/`.
- `scripts/places_family.py`: Family Places (Southend and Rayleigh exact, nearby within about 10-15 miles; no county-wide group).
- `scripts/places_spots.py`: notable spots and graves for the Family Places cards.
- `scripts/wiki_summaries.py`: Wikipedia/Wikidata summaries into `gazetteer/wiki-summaries.json`.
- `scripts/dedup_famous.py`: de-duplicates the famous list.

Gazetteer (GeoNames cities over 5,000, countries, admin-1 codes, Wikidata P2889 map, match cache) is in `gazetteer/`.

## Deploy (Cloudflare Pages)

Production deploys come from GitHub Actions on every push to `main`: `npm ci && npm run build:site`, then

```bash
npx wrangler pages deploy dist --project-name 1000-years-of-cryers --branch main
```

Needs `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` (repo secrets, or exported in your shell for a manual deploy). SPA routing comes from `public/_redirects`.

**Activation note:** the workflow lives at `ci/deploy.yml` because the GitHub token on the AI box lacks the `workflow` scope and GitHub refuses pushes that touch `.github/workflows/`. To activate it, run `gh auth refresh -h github.com -s workflow` (browser sign-in as jackmcleanc), then `mkdir -p .github/workflows && git mv ci/deploy.yml .github/workflows/deploy.yml && git commit -am 'Activate deploy workflow' && git push`. Until then, deploy by hand with the commands above.

Cloudflare's dashboard Git integration is not used (it would need the Cloudflare GitHub app installed from Jack's GitHub account).
