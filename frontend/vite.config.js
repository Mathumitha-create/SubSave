import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig(({ mode }) => {
  // VITE_ values are public browser code. Keep credentials on the server.
  const env = loadEnv(mode, process.cwd(), "VITE_");
  const unsupported = Object.keys(env).filter((key) => key !== "VITE_API_URL");
  if (unsupported.length) {
    throw new Error(
      "Unsupported public frontend variables: " +
        unsupported.join(", ") +
        ". Only VITE_API_URL is allowed; keep secrets in backend configuration.",
    );
  }
  return {
    plugins: [react()],
    server: {
      proxy: { "/api": process.env.API_PROXY || "http://localhost:18080" },
    },
    build: {
      rollupOptions: {
        output: {
          manualChunks: {
            charts: ["recharts"],
            motion: ["framer-motion"],
            react: ["react", "react-dom", "react-router-dom"],
          },
        },
      },
    },
  };
});
