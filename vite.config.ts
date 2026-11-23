import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import mantineTheme from "tailwind-preset-mantine/vite";
import { defineConfig } from "vite";

// https://vite.dev/config/
export default defineConfig({
  resolve: { tsconfigPaths: true },
  plugins: [
    react(),
    tailwindcss(),
    mantineTheme({
      input: "./src/app/mantine-theme.ts",
    }),
  ],
});
