import { defineConfig, loadEnv } from "vite";
export default defineConfig(({ mode }) => {
  const target =
    loadEnv(mode, process.cwd()).VITE_API_ORIGIN || "http://127.0.0.1:8000";
  const proxy = {
    "/api/": { target, changeOrigin: true, rewrite: (path) => path.slice(4) },
  };
  return { server: { proxy }, preview: { proxy } };
});
