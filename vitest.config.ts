import react from "@vitejs/plugin-react";
import { playwright } from "@vitest/browser-playwright";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    // mocks never leak into others
    restoreMocks: true,
    reporters: [
      "default",
      ...(process.env.CI ? (["junit"] as const) : []),
      ...(process.env.GITHUB_ACTIONS === "true" ? (["github-actions"] as const) : []),
    ],
    outputFile: { junit: ".vitest/junit/output.xml" },
    coverage: {
      provider: "v8",
      include: ["src/**/*.{ts,tsx}"],
      reporter: ["text", "cobertura", "html"],
      reportOnFailure: true,
      reportsDirectory: "./coverage",
    },
    projects: [
      {
        extends: true,
        test: {
          name: "unit",
          include: ["src/**/*.{test,spec}.{ts,tsx}"],
          exclude: ["src/**/*.browser.{test,spec}.{ts,tsx}"],
          environment: "node",
        },
      },
      {
        extends: true,
        plugins: [react()],
        optimizeDeps: {
          include: [
            "react",
            "react-dom",
            "react-dom/client",
            "@mantine/core",
            "@mantine/hooks",
            "@mantine/dropzone",
            "lucide-react",
            "react-timeago",
            "three",
            "three/addons/utils/BufferGeometryUtils.js",
            "three-wboit",
            "three-stdlib",
            "@react-three/fiber",
            "@react-three/drei",
            "konva",
            "react-konva",
            "zustand",
            "zustand/vanilla",
            "zustand/shallow",
            "immer",
            "dexie",
            "zod",
            "wouter",
            "vitest-browser-react",
            "wouter/memory-location",
            "react-error-boundary",
          ],
        },
        test: {
          name: "browser",
          include: ["src/**/*.browser.{test,spec}.{ts,tsx}"],
          testTimeout: 30_000,
          expect: { poll: { timeout: 10_000 } },
          browser: {
            enabled: true,
            headless: true,
            provider: playwright({ actionTimeout: 5_000 }),
            instances: [{ browser: "chromium" }],
          },
        },
      },
    ],
  },
});
