// Offline-testable filtering for the Cloudflare news adapter.
export function filterArticles(items, today, {maxAgeDays = 14} = {}) {
  const end = Date.parse(today + "T00:00:00Z");
  if (!Number.isFinite(end)) throw new Error("Invalid edition date");
  const seen = new Set();
  return items.filter(a => {
    if (!a || typeof a.title !== "string" || !a.title.trim() || !/^\d{4}-\d{2}-\d{2}$/.test(a.publishedDate || "")) return false;
    const day = Date.parse(a.publishedDate + "T00:00:00Z");
    if (!Number.isFinite(day) || new Date(day).toISOString().slice(0,10) !== a.publishedDate || day > end || (maxAgeDays !== null && end-day > (maxAgeDays-1)*86400000)) return false;
    let u; try { u = new URL(a.sourceUrl); } catch { return false; }
    if (u.protocol !== "https:" || u.username || u.password || u.pathname === "/") return false;
    u.hash = ""; u.pathname = u.pathname.replace(/\/$/, "");
    for (const k of [...u.searchParams.keys()]) if (k.startsWith("utm_")) u.searchParams.delete(k);
    const key = u.href;
    if (seen.has(key)) return false;
    seen.add(key); return true;
  });
}
