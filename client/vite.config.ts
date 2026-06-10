import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import viteTsconfigPaths from "vite-tsconfig-paths";
import path from "path";

// https://vitejs.dev/config/
export default defineConfig({
  build: {
    outDir: "build",
    sourcemap: false,
  },
  server: {
    port: 4000,
  },
  plugins: [react(), viteTsconfigPaths()],
  resolve: {
    alias: {
      styles: path.resolve("src/styles"),
    },
  },
});
