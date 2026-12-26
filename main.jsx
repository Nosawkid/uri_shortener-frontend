import React, { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  AreaChart,
  Area,
  ResponsiveContainer,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import {
  Link2,
  ArrowRight,
  Copy,
  QrCode,
  Download,
  CalendarDays,
  ChevronDown,
  LogOut,
  RefreshCw,
  Search,
  ArrowUpRight,
  ChartNoAxesColumn,
  Layers,
  X,
} from "lucide-react";
import "@fontsource-variable/inter";
import "./style.css";
import { api, publicOrigin, rememberLink, remaining, load } from "./data";
const fmt = (n) => n.toLocaleString("en-US");
const colors = ["#ff613a", "#282b38", "#ffb58a", "#a99bf8", "#90d6cb"];
const day = (d) =>
  new Date(d).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
function Breakdown({ rows }) {
  const [key, set] = useState("browsers");
  const counts = new Map();
  for (const row of rows)
    for (const { name, clicks } of row[key] || [])
      counts.set(name, (counts.get(name) || 0) + clicks);
  const data = Array.from(counts, ([name, value]) => ({ name, value })).sort(
    (a, b) => b.value - a.value,
  );
  const total = data.reduce((a, b) => a + b.value, 0);
  if (data.length > 5)
    data.push({
      name: "Remaining",
      value: data.splice(4).reduce((a, b) => a + b.value, 0),
    });
  return (
    <article>
      <div className="tabs">
        {["browsers", "countries"].map((k) => (
          <button
            key={k}
            className={k === key ? "active" : ""}
            onClick={() => set(k)}
          >
            {k}
          </button>
        ))}
      </div>
      {total ? (
        <>
          <div className="ring">
            <PieChart width={160} height={160}>
              <Pie
                data={data}
                dataKey="value"
                innerRadius={55}
                outerRadius={76}
                paddingAngle={2}
                stroke="none"
                startAngle={90}
                endAngle={-270}
                isAnimationActive={false}
              >
                {data.map((d, i) => (
                  <Cell key={i} fill={colors[i]} />
                ))}
              </Pie>
            </PieChart>
            <strong>
              {fmt(total)}
              <small>Clicks</small>
            </strong>
          </div>
          {data.map(({ name, value }, i) => (
            <div className="legend" key={i}>
              <i style={{ background: colors[i] }} />
              {name}
              <span />
              {fmt(value)}
              <b>{+((100 * value) / total).toFixed(1)}%</b>
            </div>
          ))}
        </>
      ) : (
        <p>No clicks in this period.</p>
      )}
    </article>
  );
}
function Login({ close }) {
  const [signup, set] = useState(false),
    [error, fail] = useState(""),
    [busy, wait] = useState(false);
  const ref = useRef();
  useEffect(() => {
    ref.current.showModal();
  }, []);
  async function submit(e) {
    e.preventDefault();
    wait(true);
    fail("");
    const { name, email, password } = Object.fromEntries(
      new FormData(e.target),
    );
    try {
      if (signup) await api("/auth/register", { name, email, password });
      sessionStorage.token = (
        await api(
          "/auth/login",
          new URLSearchParams({ username: email, password }),
        )
      ).access_token;
      location.reload();
    } catch (err) {
      fail(err.message);
      wait(false);
    }
  }
  return (
    <dialog ref={ref} onClose={close}>
      <button className="close" aria-label="Close" onClick={close}>
        <X />
      </button>
      <h2>{signup ? "Create account" : "Sign in to Relay"}</h2>
      <form onSubmit={submit}>
        {signup && <input required name="name" placeholder="Name" />}
        <input required type="email" name="email" placeholder="Email address" />
        <input
          required
          type="password"
          name="password"
          placeholder="Password"
        />
        {error && <p role="alert">{error}</p>}
        <button className="primary" disabled={busy}>
          {signup ? "Create account" : "Sign in"} <ArrowRight />
        </button>
      </form>
      <button
        disabled={busy}
        onClick={() => {
          set(!signup);
          fail("");
        }}
      >
        {signup ? "Already registered? Sign in" : "New here? Create an account"}
      </button>
    </dialog>
  );
}
const codes = new Map();
function QRDialog({ url, close }) {
  const ref = useRef();
  const [image, setImage] = useState(""),
    [error, fail] = useState(""),
    [seconds, setSeconds] = useState(0),
    [attempt, retry] = useState(0);
  useEffect(() => {
    ref.current.showModal();
  }, []);
  useEffect(() => {
    let active = true,
      src,
      timer;
    async function generate() {
      fail("");
      try {
        let blob = codes.get(url);
        if (!blob) {
          blob = await api("/urls/qr?" + new URLSearchParams({ url }));
          if (codes.size >= 30) codes.delete(codes.keys().next().value);
          codes.set(url, blob);
        }
        if (active) {
          src = URL.createObjectURL(blob);
          setImage(src);
        }
      } catch (e) {
        if (!active) return;
        if (!remaining("/urls/qr")) return fail(e.message);
        fail("QR generation limit reached.");
        setSeconds(remaining("/urls/qr"));
        timer = setInterval(() => {
          const n = remaining("/urls/qr");
          setSeconds(n);
          if (!n) clearInterval(timer);
        }, 1000);
      }
    }
    generate();
    return () => {
      active = false;
      clearInterval(timer);
      if (src) URL.revokeObjectURL(src);
    };
  }, [url, attempt]);
  return (
    <dialog className="qr" ref={ref} onClose={close} aria-label="Link QR code">
      <button className="close" aria-label="Close" onClick={close}>
        <X />
      </button>
      <h2>QR code</h2>
      <p>{url}</p>
      {image ? (
        <>
          <img src={image} alt={"QR code for " + url} />
          <a
            className="primary"
            download={url.split("/").pop() + ".png"}
            href={image}
          >
            <Download />
            Download PNG
          </a>
        </>
      ) : error ? (
        <>
          <p role="alert">{error}</p>
          <button disabled={seconds > 0} onClick={() => retry((n) => n + 1)}>
            {seconds ? "Retry in " + seconds + "s" : "Try again"}
          </button>
        </>
      ) : (
        <p role="status">Generating QR code…</p>
      )}
    </dialog>
  );
}
function App() {
  const live = !!sessionStorage.token;
  const [qr, setQr] = useState(null);
  const [login, show] = useState(false),
    [days, range] = useState(7),
    [version, refresh] = useState(0),
    [data, save] = useState(null),
    [error, fail] = useState(""),
    [slug, select] = useState(""),
    [search, filter] = useState(""),
    [created, result] = useState(""),
    [busy, wait] = useState(false),
    [message, tell] = useState(""),
    [links, page] = useState(false);
  useEffect(() => {
    const c = new AbortController();
    save(null);
    fail("");
    load(days, live, c.signal)
      .then(save)
      .catch((e) => {
        if (!c.signal.aborted) fail(e.message);
      });
    return () => c.abort();
  }, [days, version, live]);
  useEffect(() => {
    const id = setTimeout(() => tell(""), 3000);
    return () => clearTimeout(id);
  }, [message]);
  const urls = data?.urls || [],
    rows = urls.filter((u) => !slug || u.slug === slug);
  const daily = (data?.dates || []).map((date) => ({
    date: day(date),
    clicks: 0,
  }));
  const map = new Map(data?.dates.map((d, i) => [d, daily[i]]));
  for (const u of rows)
    for (const d of u.daily_clicks || [])
      if (map.has(d.date)) map.get(d.date).clicks += d.clicks;
  const total = rows.reduce((s, u) => s + u.clicks, 0);
  const visible = urls
    .filter((u) =>
      (u.slug + " " + u.original_link)
        .toLowerCase()
        .includes(search.toLowerCase()),
    )
    .sort((a, b) => b.clicks - a.clicks);
  async function create(e) {
    e.preventDefault();
    const form = e.target,
      original_link = form.url.value.trim();
    if (!/^https?:\/\//i.test(original_link))
      return tell("Enter an http or https URL.");
    if (!live) return show(true);
    wait(true);
    result("");
    try {
      const { short_url } = await api("/urls/", { original_link });
      result(rememberLink(short_url));
      form.reset();
      filter("");
      select("");
      refresh((v) => v + 1);
    } catch (e) {
      tell(e.message);
    } finally {
      wait(false);
    }
  }
  async function copy(url) {
    try {
      await navigator.clipboard.writeText(url);
      tell("Link copied");
    } catch {
      prompt("Copy link", url);
    }
  }
  return (
    <>
      <header>
        <nav>
          <strong>
            <Layers />
            Relay
          </strong>
          <button
            className={!links ? "current" : ""}
            onClick={() => {
              page(false);
              select("");
            }}
          >
            <ChartNoAxesColumn />
            Overview
          </button>
          <button className={links ? "current" : ""} onClick={() => page(true)}>
            <Link2 />
            My links
          </button>
          <span />
          {live ? (
            <button
              onClick={() => {
                sessionStorage.removeItem("token");
                location.reload();
              }}
            >
              <LogOut />
              Sign out
            </button>
          ) : (
            <>
              <small>Sample data</small>
              <button className="dark" onClick={() => show(true)}>
                Sign in <ArrowRight />
              </button>
            </>
          )}
        </nav>
      </header>
      <main>
        <section>
          <h1>{links ? "My links" : "Overview"}</h1>
          <span />
          <button
            className="box"
            aria-label="Refresh"
            onClick={() => refresh((v) => v + 1)}
          >
            <RefreshCw />
          </button>
          <label className="box">
            <CalendarDays />
            <select
              aria-label="Date range"
              value={days}
              onChange={(e) => range(+e.target.value)}
            >
              {[7, 14, 30, 90].map((n) => (
                <option key={n} value={n}>
                  Last {n} days
                </option>
              ))}
            </select>
            <ChevronDown />
          </label>
        </section>
        <form className="shorten" onSubmit={create}>
          <Link2 />
          <input
            name="url"
            required
            type="url"
            maxLength={2083}
            placeholder="Paste a long URL to shorten it"
            aria-label="Long URL"
          />
          <button disabled={busy} className="primary">
            Shorten link <ArrowRight />
          </button>
        </form>
        {created && (
          <section>
            <a href={created} target="_blank" rel="noreferrer">
              {created}
            </a>
            <button onClick={() => copy(created)}>
              <Copy />
              Copy
            </button>
            <button onClick={() => setQr(created)}>
              <QrCode />
              QR code
            </button>
          </section>
        )}
        {error ? (
          <p role="alert">{error}</p>
        ) : !data ? (
          <p>Loading analytics…</p>
        ) : (
          <>
            {!links && (
              <div className="charts">
                <article>
                  <section>
                    <h2>Click activity</h2>
                    <span />
                    <label className="box">
                      <select
                        aria-label="Analyze link"
                        value={slug}
                        onChange={(e) => select(e.target.value)}
                      >
                        <option value="">All links</option>
                        {urls.map((u) => (
                          <option key={u.slug}>{u.slug}</option>
                        ))}
                      </select>
                      <ChevronDown />
                    </label>
                  </section>
                  <div className="metric">
                    {fmt(total)} <small>Total clicks</small>
                  </div>
                  <ResponsiveContainer width="100%" height={242}>
                    <AreaChart
                      data={daily}
                      margin={{ right: 20, top: 10, bottom: 4 }}
                    >
                      <defs>
                        <linearGradient id="fill" x1="0" y1="0" x2="0" y2="1">
                          <stop stopColor={colors[0]} stopOpacity=".28" />
                          <stop
                            offset="100%"
                            stopColor={colors[0]}
                            stopOpacity=".01"
                          />
                        </linearGradient>
                      </defs>
                      <CartesianGrid vertical={false} strokeDasharray="4 4" />
                      <XAxis dataKey="date" tickMargin={10} minTickGap={20} />
                      <YAxis allowDecimals={false} width={44} />
                      <Tooltip />
                      <Area
                        type="monotone"
                        name="Clicks"
                        dataKey="clicks"
                        stroke={colors[0]}
                        strokeWidth={3}
                        fill="url(#fill)"
                        dot={
                          days <= 14
                            ? { r: 4, fill: "white", strokeWidth: 2 }
                            : false
                        }
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </article>
                <Breakdown rows={rows} />
              </div>
            )}
            <article>
              <section>
                <h2>{links ? "All links" : "Link performance"}</h2>
                <small>{urls.length}</small>
                <span />
                <label className="box">
                  <Search />
                  <input
                    type="search"
                    placeholder="Search links"
                    value={search}
                    onChange={(e) => filter(e.target.value)}
                  />
                </label>
              </section>
              <div className="scroll">
                <table>
                  <thead>
                    <tr>
                      <th>Short link</th>
                      <th>Destination</th>
                      <th>Clicks ↓</th>
                      <th>Analytics</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visible.map((u) => {
                      const url =
                        (live ? publicOrigin() : "https://relay.example") +
                        "/" +
                        u.slug;
                      return (
                        <tr key={u.slug}>
                          <td>
                            <div>
                              <Link2 />
                              {live ? (
                                <a href={url} target="_blank" rel="noreferrer">
                                  {url.split("//")[1]}
                                </a>
                              ) : (
                                url.slice(8)
                              )}
                              <button
                                aria-label="Copy short link"
                                onClick={() => copy(url)}
                              >
                                <Copy />
                              </button>
                              <button
                                title="Show QR code"
                                aria-label={"QR code for " + u.slug}
                                onClick={() => (live ? setQr(url) : show(true))}
                              >
                                <QrCode />
                              </button>
                            </div>
                          </td>
                          <td>
                            <a
                              href={
                                /^https?:\/\//i.test(u.original_link)
                                  ? u.original_link
                                  : undefined
                              }
                              target="_blank"
                              rel="noreferrer"
                            >
                              {u.original_link}
                            </a>
                          </td>
                          <td>{fmt(u.clicks)}</td>
                          <td>
                            <button
                              aria-label={"Analyze " + u.slug}
                              onClick={() => {
                                page(false);
                                select(u.slug);
                                window.scrollTo(0, 0);
                              }}
                            >
                              <ArrowUpRight />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              {!visible.length && (
                <p>
                  {search
                    ? "No matching links."
                    : "Shorten your first link above."}
                </p>
              )}
            </article>
          </>
        )}
      </main>
      {qr && <QRDialog url={qr} close={() => setQr(null)} />}
      {login && <Login close={() => show(false)} />}
      {message && <aside role="status">{message}</aside>}
    </>
  );
}
createRoot(document.getElementById("root")).render(<App />);
