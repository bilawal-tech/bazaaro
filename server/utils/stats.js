// Admin dashboard ke hisaab: seedhe, bina database ke (test ho sakte hain).
const DAY_MS = 24 * 60 * 60 * 1000;
const TZ = 'Asia/Karachi'; // Pakistan ke din ke hisaab se (UTC+5, daylight saving nahi)

// Pakistan ki tareekh "YYYY-MM-DD"
function dayKey(date) {
  return new Date(date.getTime() + 5 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

// Pichhle `days` din (aaj tak). Jis din koi order nahi uska 0 bharta hai taake chart mein gap na aaye.
// rows: [{ _id: 'YYYY-MM-DD', revenue, orders }]
function buildDailySeries(rows, days = 30, now = new Date()) {
  const byDay = new Map((rows || []).map((r) => [r._id, r]));
  const out = [];
  for (let i = days - 1; i >= 0; i -= 1) {
    const key = dayKey(new Date(now.getTime() - i * DAY_MS));
    const r = byDay.get(key);
    out.push({ date: key, revenue: r?.revenue || 0, orders: r?.orders || 0 });
  }
  return out;
}

// Pichhle 7 din ka total aur us se pehle ke 7 din ka total (series kam se kam 14 din ki ho)
function weekCompare(series) {
  const sum = (arr, k) => arr.reduce((n, d) => n + d[k], 0);
  const last = series.slice(-7);
  const prev = series.slice(-14, -7);
  return {
    revenue: { current: sum(last, 'revenue'), previous: sum(prev, 'revenue') },
    orders: { current: sum(last, 'orders'), previous: sum(prev, 'orders') },
  };
}

// Percent badlao. Pehle 0 tha to nateeja null (chart par "new" ya kuch nahi dikhao).
function pctChange(current, previous) {
  if (!previous) return null;
  return Math.round(((current - previous) / previous) * 1000) / 10;
}

// [{ _id: 'x', count }] ko { x: count } banao, aur jo keys maangi hain wo 0 se shuru hon
function countsMap(rows, keys = []) {
  const out = Object.fromEntries(keys.map((k) => [k, 0]));
  (rows || []).forEach((r) => { if (r._id != null) out[r._id] = (out[r._id] || 0) + r.count; });
  return out;
}

module.exports = { TZ, dayKey, buildDailySeries, weekCompare, pctChange, countsMap };
