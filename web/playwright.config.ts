import { defineConfig } from "@playwright/test";

const baseURL = "http://127.0.0.1:8110";
export default defineConfig({
  testDir:
    process.env.LEDGER_REVIEW === "1" && process.env.LEDGER_IMAGE_TEST !== "1"
      ? "./review"
      : "./e2e",
  workers: 1,
  timeout: 20000,
  use: {
    baseURL,
    browserName: "chromium",
    launchOptions: { executablePath: process.env.CHROMIUM_PATH },
  },
  webServer:
    process.env.LEDGER_IMAGE_TEST === "1"
      ? undefined
      : {
          command: "python -m tests.serve",
          cwd: "..",
          url: baseURL + "/api/cases",
          gracefulShutdown: { signal: "SIGTERM", timeout: 3000 },
        },
});
