export function publicOrigin() {
  return (
    sessionStorage.shortOrigin ||
    import.meta.env?.VITE_SHORT_ORIGIN ||
    import.meta.env?.VITE_API_ORIGIN ||
    "http://localhost:8000"
  ).replace(/\/$/, "");
}
export function rememberLink(value) {
  const url = new URL(value);
  if (!["https:", "http:"].includes(url.protocol))
    throw Error("Invalid short link domain.");
  sessionStorage.shortOrigin = url.origin;
  return url.href;
}
const limits = new Map();
export function remaining(path) {
  return Math.max(0, Math.ceil(((limits.get(path) || 0) - Date.now()) / 1000));
}
function limitError(key) {
  return Error(
    "Rate limit reached. Try again in " + remaining(key) + " seconds.",
  );
}

export async function api(path, body, signal) {
  const key = path.split("?")[0];
  if (remaining(key)) throw limitError(key);
  const form = body instanceof URLSearchParams;
  const token = sessionStorage.token;
  const res = await fetch("/api" + path, {
    signal,
    method: body ? "POST" : "GET",
    headers: {
      ...(token && { Authorization: "Bearer " + token }),
      ...(body && !form && { "Content-Type": "application/json" }),
    },
    ...(body && { body: form ? body : JSON.stringify(body) }),
  });
  if (res.status === 429) {
    const retry = res.headers.get("Retry-After");
    const seconds =
      Number(retry) > 0
        ? Number(retry)
        : retry && isNaN(Number(retry))
          ? (Date.parse(retry) - Date.now()) / 1000
          : 60;
    limits.set(key, Date.now() + 1000 * (seconds > 0 ? seconds : 60));
    throw limitError(key);
  }
  if (res.ok && key === "/urls/qr") {
    if (!res.headers.get("content-type")?.startsWith("image/png"))
      throw Error("Expected a PNG image. Check the QR endpoint.");
    return res.blob();
  }
  const data = await res.json().catch(() => null);
  if (res.status === 401 && token && token === sessionStorage.token) {
    sessionStorage.removeItem("token");
    location.reload();
  }
  if (!res.ok || !data)
    throw Error(
      data?.detail?.[0]?.msg ||
        data?.detail ||
        data?.error ||
        "Cannot reach the API. Check that FastAPI is running.",
    );
  return data;
}
const dateAt = (offset) =>
  new Date(Date.now() - offset * 86400000).toISOString().slice(0, 10);
function sample(dates) {
  return [
    "figma.com/community/design-kit",
    "github.com/explore",
    "notion.so/templates",
    "youtube.com/feed/trending",
    "dribbble.com/shots",
  ].map((url, i) => {
    const daily_clicks = dates.map((date, j) => ({
      date,
      clicks: Math.round(
        [220, 150, 100, 60, 30][i] *
          ([0.42, 0.69, 0.53, 0.96, 0.74, 1.26, 1.08][j % 7] +
            0.24 * Math.sin(j * 2 + i) +
            (j / dates.length) * 0.32),
      ),
    }));
    const clicks = daily_clicks.reduce((s, d) => s + d.clicks, 0);
    function split(names) {
      let left = clicks;
      return names.map((name, k) => {
        const n =
          k === 3
            ? left
            : Math.floor(clicks * [0.49 + i * 0.03, 0.26, 0.12][k]);
        left -= n;
        return { name, clicks: n };
      });
    }
    return {
      slug: ["design-kit", "dev-tools", "templates", "watch", "inspire"][i],
      original_link: "https://" + url,
      clicks,
      daily_clicks,
      browsers: split(["Chrome", "Safari", "Firefox", "Other"]),
      countries: split(["US", "IN", "GB", "DE"]),
    };
  });
}
export async function load(days, live, signal) {
  const dates = Array.from({ length: days }, (_, i) => dateAt(days - i - 1));
  const query = "?start_date=" + dates[0] + "&end_date=" + dates.at(-1);
  if (!live) return { dates, urls: sample(dates) };
  const { urls } = await api("/urls/analytics" + query, null, signal);
  const queue = urls.filter((u) => u.clicks);
  async function worker() {
    while (queue.length) {
      const u = queue.pop();
      Object.assign(
        u,
        await api(
          "/urls/" + encodeURIComponent(u.slug) + "/analytics" + query,
          null,
          signal,
        ),
      );
    }
  }
  await Promise.all(Array.from({ length: 4 }, worker));
  return { dates, urls };
}
