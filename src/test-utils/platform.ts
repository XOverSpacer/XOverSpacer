import { server } from "vitest/browser";

export const shouldRunVrt = server.platform === "linux" && server.browser === "chromium";
