# Relay

Run npm ci and npm run dev with FastAPI on port 8000. Open http://localhost:5173 and sign in or register for live data. Signed-out sample links use a reserved example domain and cannot redirect. Sessions use tab session storage.

For another backend set VITE_API_ORIGIN in .env.local to its browser-accessible origin and restart Vite. For deployment run npm run build and serve dist with a reverse proxy forwarding /api/* to FastAPI with /api stripped. Vite dev and preview include this proxy.

Date ranges include today in UTC. The dashboard fetches details for links with clicks, four at a time. Country reporting depends on the backend receiving supported CDN headers.

Set VITE_SHORT_ORIGIN to the public redirect origin (same HTTPS origin as backend DOMAIN, without a trailing slash) when it differs from VITE_API_ORIGIN. Existing analytics rows only provide slugs. After creation the dashboard uses the returned short URL origin for this tab. Use a dedicated short domain or root path for redirects.

Signed-in users can preview and download PNGs for their short links. Up to 30 QR images are reused in memory until reload. HTTP 429 responses pause requests to the affected endpoint for Retry-After or a fallback minute.

Run node --test data.test.js to check API behavior.

## Deploy on Vercel

1. Import this repository using the Vite preset and the repository root. The build command is `npm run build` and output is `dist`.
2. Set `VITE_API_ORIGIN` to the public HTTPS origin of your deployed FastAPI service, for example `https://api.example.com`. Leave off the path and trailing slash. The included vercel.mjs forwards /api requests to that service.
3. If your backend DOMAIN differs from the API origin, set `VITE_SHORT_ORIGIN` to DOMAIN as well. Both variables are public. Keep database credentials and JWT secrets on the backend.
4. Deploy or redeploy after changing environment variables. Check `/api/health` on the frontend domain, then sign in and create a link. Without an API origin only the sample dashboard works.
