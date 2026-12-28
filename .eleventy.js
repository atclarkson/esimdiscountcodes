const markdownIt = require("markdown-it");
const pluginRss = require("@11ty/eleventy-plugin-rss");
const { execSync } = require("node:child_process");
const { DateTime } = require("luxon");

module.exports = function (eleventyConfig) {
  // Passthrough
  eleventyConfig.addPassthroughCopy("src/style/style.css");
  eleventyConfig.addPassthroughCopy("src/assets");
  eleventyConfig.addPassthroughCopy("src/robots.txt");

  // RSS plugin
  eleventyConfig.addPlugin(pluginRss);

  // Global data
  eleventyConfig.addGlobalData("buildTime", () => new Date().toISOString());
  eleventyConfig.addGlobalData("site", {
    url: "https://esimdiscountcodes.com",
    name: "eSIM Discount Codes",
  });

  // i18n: src/_data/locales.json is the single registry of enabled
  // languages. The default locale (English) is unprefixed at the site
  // root, exactly as it is today - adding a locale never moves or
  // reissues an existing URL. A new locale gets a prefixed subtree
  // (e.g. /de/holafly/) driven by its own templates; see I18N.md for
  // the full pattern. These are just the defaults a page falls back to
  // when it doesn't declare its own `locale` (i.e. every page today).
  const locales = require("./src/_data/locales.json");
  const defaultLocaleEntry = locales.find((l) => l.default) || locales[0];
  eleventyConfig.addGlobalData("defaultLocale", defaultLocaleEntry.code);
  eleventyConfig.addGlobalData("locale", defaultLocaleEntry.code);
  eleventyConfig.addGlobalData("ogLocale", defaultLocaleEntry.ogLocale);

  // Existing date filter
  eleventyConfig.addFilter("date", function (date, format) {
    const d = new Date(date);
    if (format === "YYYY-MM-DD") return d.toISOString().split("T")[0];
    return d.toISOString();
  });

  // NEW: pretty and ISO date helpers (used in templates)
  // Month/day names follow the page's locale (third arg, else the page's own
  // `locale` data) so /de/ and /es/ pages never show "October" in English.
  eleventyConfig.addFilter("fmtDate", function (d, fmt = "LLLL d, yyyy", loc) {
    const l = loc || (this && this.ctx && this.ctx.locale) || "en";
    return DateTime.fromJSDate(new Date(d), { zone: "utc" }).setLocale(l).toFormat(fmt);
  });
  eleventyConfig.addFilter("fmtISO", (d) =>
    DateTime.fromJSDate(new Date(d), { zone: "utc" }).toISO()
  );

  // Git last modified
  eleventyConfig.addFilter("gitLastMod", function (inputPath, fallbackDate) {
    try {
      const out = execSync(`git log -1 --format=%cI "${inputPath}"`, {
        stdio: ["ignore", "pipe", "ignore"],
      })
        .toString()
        .trim();
      return out || fallbackDate;
    } catch {
      return fallbackDate;
    }
  });

  // Markdown
  const md = markdownIt({ html: true, breaks: true, linkify: true });
  eleventyConfig.setLibrary("md", md);

  // includeMarkdown filter
  eleventyConfig.addFilter("includeMarkdown", function (filePath) {
    const fs = require("fs");
    const path = require("path");
    const fullPath = path.join("src", filePath);
    try {
      if (fs.existsSync(fullPath)) {
        const content = fs.readFileSync(fullPath, "utf8");
        return md.render(content);
      }
      return "";
    } catch (err) {
      console.error(`Error reading markdown file: ${fullPath}`, err);
      return "";
    }
  });

  // providerEntries
  eleventyConfig.addGlobalData("providerEntries", () => {
    const codes = require("./src/_data/codes.json");
    return Object.entries(codes);
  });

  // Always render our own/primary code first, regardless of JSON array order.
  // Stable sort: valid primary codes first, then everything else in place.
  eleventyConfig.addFilter("sortedCodes", function (codes) {
    if (!Array.isArray(codes)) return codes;
    const rank = (c) => (c.isPrimary && !c.isInvalid ? 0 : 1);
    return [...codes].sort((a, b) => rank(a) - rank(b));
  });

  // Look up a specific code object by code string, so article copy can
  // reference the live primary code/discount instead of a hardcoded value.
  eleventyConfig.addFilter("findCode", function (codes, code) {
    if (!Array.isArray(codes)) return null;
    return codes.find((c) => c.code === code) || codes[0] || null;
  });

  // Look up a comparisons.json entry by slug, so the /compare/ hub page can
  // group curated slug lists into categories without depending on
  // Nunjucks's selectattr/first support.
  eleventyConfig.addFilter("findComparison", function (comparisons, slug) {
    if (!Array.isArray(comparisons)) return null;
    return comparisons.find((c) => c.slug === slug) || null;
  });

  // First N items of an array. Nunjucks's own `slice` filter partitions an
  // array into N groups (Jinja2-style), not a start/stop range, so it can't
  // be used for "just the first 5" the way it looks like it should.
  eleventyConfig.addFilter("limit", function (arr, n) {
    if (!Array.isArray(arr)) return arr;
    return arr.slice(0, n);
  });

  // comparisons.json entries whose slug isn't in the given list of already
  // hand-categorized slugs. Backs the /compare/ hub's "More Comparisons"
  // catch-all, so a new comparison the recurring content routine adds is
  // never dropped off the hub just because nobody has sorted it into a
  // named category yet.
  eleventyConfig.addFilter("excludeSlugs", function (comparisons, usedSlugs) {
    if (!Array.isArray(comparisons)) return [];
    const used = new Set(usedSlugs || []);
    return comparisons.filter((c) => !used.has(c.slug));
  });

  // comparisons.json entries matching a curated list of slugs, in that
  // order, skipping any slug that doesn't (yet) exist. Lets the /compare/
  // hub define each category as a plain slug list instead of juggling two
  // different shapes of "category" data.
  eleventyConfig.addFilter("resolveSlugs", function (comparisons, slugs) {
    if (!Array.isArray(comparisons) || !Array.isArray(slugs)) return [];
    return slugs
      .map((slug) => comparisons.find((c) => c.slug === slug))
      .filter(Boolean);
  });

  // Whether a provider's code list includes our own affiliate code
  // (valid, not invalidated). Used to prioritize our own providers in
  // places like nav ordering, instead of raw list position.
  // Turn the ALL-CAPS discount strings in codes.json into readable sentence case.
  eleventyConfig.addFilter("niceCase", function (str) {
    if (typeof str !== "string") return str;
    let t = str.toLowerCase();
    t = t.charAt(0).toUpperCase() + t.slice(1);
    return t
      .replace(/esims?\b/g, (m) => "eSIM" + (m.endsWith("s") ? "s" : ""))
      .replace(/\b(jan|feb|mar|apr|jun|jul|aug|sep|oct|nov|dec)\b/g, (m) => m.charAt(0).toUpperCase() + m.slice(1));
  });

  // Locale-aware version of niceCase for translated discount strings.
  // German capitalises nouns, so lowercasing everything (as niceCase does)
  // would print "20% rabatt". For "de" we lowercase, then re-capitalise a
  // small noun list (and each part of hyphenated compounds).
  const DE_NOUNS = new Set(["rabatt","kauf","tarife","tarif","bestellung","bestellwert","sortiment","datentarife","ferienangebot","monatstarife","bonus","app","global","orange","sonderrabatt","dez","jan","feb","mär","apr","mai","jun","jul","aug","sep","okt","nov"]);
  eleventyConfig.addFilter("niceCaseLoc", function (str, loc) {
    if (typeof str !== "string") return str;
    if (loc !== "de") {
      let t = str.toLowerCase();
      t = t.charAt(0).toUpperCase() + t.slice(1);
      return t.replace(/esims?\b/g, (m) => "eSIM" + (m.endsWith("s") ? "s" : "")).replace(/\borange\b/g, "Orange");
    }
    let t = str.toLowerCase().split(/(\s+)/).map((w) =>
      w.split("-").map((part) => {
        const bare = part.replace(/[^a-zäöüß]/g, "");
        if (/^esims?$/.test(bare)) return part.replace(/esim/, "eSIM");
        if (DE_NOUNS.has(bare)) return part.replace(bare, bare.charAt(0).toUpperCase() + bare.slice(1));
        return part;
      }).join("-")
    ).join("");
    return t.charAt(0).toUpperCase() + t.slice(1);
  });

  eleventyConfig.addFilter("hasOwnCode", function (codes) {
    if (!Array.isArray(codes)) return false;
    return codes.some((c) => c.code === "ADAMANDLINDS" && !c.isInvalid);
  });

  // Best code actually worth advertising right now: prefers a valid
  // primary code, falls back to any other valid code, so a temporarily
  // broken primary code doesn't hide a provider's other working codes
  // (or get shown as if it still works).
  eleventyConfig.addFilter("bestValidCode", function (codes) {
    if (!Array.isArray(codes)) return null;
    return (
      codes.find((c) => c.isPrimary && !c.isInvalid) ||
      codes.find((c) => !c.isInvalid) ||
      null
    );
  });

  // Whether a provider has a written article, independent of whether it
  // currently has any codes to show - some providers (e.g. BNEsim) have a
  // genuine de-templatized article even with zero working codes, and that
  // article should still render instead of the "coming soon" stub.
  eleventyConfig.addFilter("hasContentFile", function (key, lang) {
    const fs = require("fs");
    const path = require("path");
    const dir = lang ? `content/${lang}` : "content";
    return fs.existsSync(path.join(__dirname, "src/_includes", dir, `${key}.njk`));
  });

  // Used by sitemap-pages.njk to skip pages that already get their own
  // dedicated, fully-multilingual entries in sitemap-providers.xml /
  // sitemap-comparisons.xml, so a provider/comparison URL is never listed
  // in two sitemaps at once.
  eleventyConfig.addFilter("startsWith", function (str, prefix) {
    return typeof str === "string" && str.indexOf(prefix) === 0;
  });

  // i18n: any page that wants a translated-language counterpart sets
  // `translationKey` (e.g. "provider:holafly") and `locale` (e.g. "de")
  // in its own eleventyComputed. This collection groups every such page
  // by translationKey into { translationKey, locales: { en: "/x/", de:
  // "/de/x/" } }, which is how meta.njk and the sitemaps find a page's
  // alternate-language URLs without any page needing to know about any
  // other page. A translationKey with only one locale (the current,
  // English-only reality) simply produces no hreflang output yet - nothing
  // to fix when the next locale is added, it activates on its own.
  eleventyConfig.addCollection("i18nMap", (collectionApi) => {
    const map = {};
    for (const item of collectionApi.getAll()) {
      const key = item.data.translationKey;
      const itemLocale = item.data.locale;
      if (!key || !itemLocale) continue;
      if (!map[key]) map[key] = {};
      map[key][itemLocale] = item.url;
    }
    return Object.entries(map).map(([translationKey, localeUrls]) => ({
      translationKey,
      locales: localeUrls,
    }));
  });

  // Shared-chrome translation lookup: t("header.findACode", locale). Falls
  // back to English, then to the raw key, so a missing translation never
  // breaks a build or renders blank.
  eleventyConfig.addFilter("t", function (key, localeCode) {
    const i18n = require("./src/_data/i18n.json");
    const loc = localeCode || "en";
    return (i18n[loc] && i18n[loc][key]) || (i18n.en && i18n.en[key]) || key;
  });

  // Look up one page's alternate-language URL map by its translationKey.
  eleventyConfig.addFilter("i18nAlternates", function (i18nMapCollection, translationKey) {
    if (!translationKey || !Array.isArray(i18nMapCollection)) return {};
    const entry = i18nMapCollection.find((e) => e.translationKey === translationKey);
    return entry ? entry.locales : {};
  });

  // The homepage URL for a given locale (e.g. "/" for the default locale,
  // "/de/" for a prefixed one). Single source of truth so no template
  // (header logo, breadcrumbs, etc.) hardcodes "/" and silently sends a
  // non-default-locale reader back to the English homepage.
  eleventyConfig.addFilter("homeUrl", function (localeCode) {
    const localeMeta = require("./src/_data/locales.json");
    const entry = localeMeta.find((l) => l.code === localeCode);
    return entry && entry.prefix ? "/" + entry.prefix + "/" : "/";
  });

  // Format a { locale: url } alternates map as sitemap hreflang
  // annotations (xhtml:link, per Google's sitemap i18n spec), including
  // an x-default pointing at the site's default-locale version.
  eleventyConfig.addFilter("hreflangs", function (alternates, siteUrl) {
    if (!alternates || Object.keys(alternates).length < 2) return "";
    const localeMeta = require("./src/_data/locales.json");
    const toAbs = (u) => (u.startsWith("http") ? u : siteUrl.replace(/\/$/, "") + u);
    let out = "";
    for (const [code, url] of Object.entries(alternates)) {
      const hreflang = (localeMeta.find((l) => l.code === code) || {}).hreflang || code;
      out += `\n    <xhtml:link rel="alternate" hreflang="${hreflang}" href="${toAbs(url)}"/>`;
    }
    const defaultCode = (localeMeta.find((l) => l.default) || localeMeta[0]).code;
    if (alternates[defaultCode]) {
      out += `\n    <xhtml:link rel="alternate" hreflang="x-default" href="${toAbs(alternates[defaultCode])}"/>`;
    }
    return out;
  });

  // Keep this at the end. Nothing after this.
  return {
    dir: { input: "src", output: "_site" },
  };
};
