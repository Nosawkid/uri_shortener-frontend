const origin = process.env.VITE_API_ORIGIN?.trim().replace(/\/$/, "");

// With no API configured the signed-out dashboard still works as a demo.
if (origin && (new URL(origin).protocol !== "https:" || new URL(origin).origin !== origin)) {
  throw new Error("Set VITE_API_ORIGIN to an HTTPS origin like https://api.example.com");
}

export const config = {
  framework: "vite",
  outputDirectory: "dist",
  rewrites: origin ? [
    { source: "/api/urls", destination: origin + "/urls/" },
    { source: "/api/:path*", destination: origin + "/:path*" },
  ] : [],
};
