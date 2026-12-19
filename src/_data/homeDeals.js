// Time-limited deals for the homepage, computed at build time from codes.json
// so the "ending soon" list never shows a code that has already expired.
const codes = require("./codes.json");

module.exports = function () {
  const now = new Date();
  const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const horizon = 45 * 24 * 3600 * 1000;
  const out = [];
  for (const [key, provider] of Object.entries(codes)) {
    for (const c of provider.codes || []) {
      if (c.isInvalid || !c.expiryDate) continue;
      const end = new Date(c.expiryDate + "T00:00:00Z");
      const ms = end - today;
      if (ms < 0 || ms > horizon) continue;
      out.push({
        key,
        name: provider.name,
        code: c.code,
        discount: c.discount,
        expiryDate: c.expiryDate,
        daysLeft: Math.round(ms / 86400000),
        terms: c.terms || "",
        isOwn: c.type === "affiliate",
      });
    }
  }
  out.sort((a, b) => a.daysLeft - b.daysLeft);
  return out.slice(0, 6);
};
