# Homepage refresh (every maintenance run)

The English homepage (`src/index.njk`) is built from live data plus one hand-refreshed block.

Automatic on every build (no action needed):
- Month/year in the H1, code and provider counts.
- "Deals ending soon" (`src/_data/homeDeals.js`): non-invalid codes in `codes.json` expiring within 45 days. Never lists an expired code.

Refresh by hand each run, in `src/_data/homeTopic.json`:
1. Pick a NEW topic that fits the date and travel season (holidays, ski season, Lunar New Year, spring break, summer Europe, back-to-school, hurricane season, etc.). Do not reuse last run's topic.
2. Rewrite `kicker`, `heading`, `intro`, `picks` (3-4 providers, each with a `label` and `reason`), `tips`, and `compare` (slugs that exist in `comparisons.json`).
3. Update `metaTitle`, `metaDescription` and `updated` (today, ISO date).
4. Only claim things verifiable from `codes.json`, a provider's own site, or an existing article on this site. No em dashes. Providers in `picks` must have a page at `/<key>/`.
5. Optional but preferred: set `image` (src under `/assets/`, real width/height, honest alt). Use adults-only or scenery from AL_Vault, or a licensed Storyblocks image resized to about 1200px wide. Never children's faces. Credit is not required for Storyblocks.
6. Build and check the homepage H1, title, and that every `compare` link resolves.

German, Spanish and French homepages use the same layout via `src/_includes/home-localized.njk`. They share `homeTopic.json` for structure (picks' provider keys, `compare` slugs, `image`, `updated`) but their words live in `src/_data/homeTopicI18n.json` (per-locale metaTitle, metaDescription, imageAlt, kicker, heading, intro, picks[label,reason] in the SAME ORDER as `homeTopic.picks`, tips) and `src/_data/homeStrings.json` (UI text and FAQ). Every refresh of `homeTopic.json` must be mirrored in `homeTopicI18n.json` for de, es and fr in the same run. Any code shown in the deals table or provider table needs a codesDe/Es/Fr overlay entry (discount, description, and `terms` for time-limited codes), otherwise English leaks into the translated page.
