import { defineConfig, devices } from "@playwright/test";

const port = 3417;
const databasePort = 3418;
// Este arquivo define as próprias larguras, então não precisa dos perfis de celular.
const ownViewport = "**/layout.spec.ts";
const isCI = Boolean(process.env.CI);

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 1 : 0,
  reporter: isCI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: `http://localhost:${port}`,
    locale: "pt-BR",
    timezoneId: "America/Sao_Paulo",
    trace: "retain-on-failure",
  },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "firefox", use: { ...devices["Desktop Firefox"] } },
    { name: "webkit", use: { ...devices["Desktop Safari"] } },
    { name: "chromium-celular", testIgnore: ownViewport, use: { ...devices["Pixel 7"] } },
    { name: "webkit-celular", testIgnore: ownViewport, use: { ...devices["iPhone 15"] } },
  ],
  webServer: [
    {
      command: `npx tsx tests/support/database-server.ts ${databasePort}`,
      port: databasePort,
      reuseExistingServer: false,
      stderr: "pipe",
    },
    {
      command: `npm run start -- --port ${port}`,
      url: `http://localhost:${port}`,
      // Nunca aproveita um servidor aberto: outro projeto na mesma porta passaria por este.
      reuseExistingServer: false,
      stderr: "pipe",
      // Os testes nunca usam o banco de quem roda: só o que nasce com eles, na memória.
      env: { DATABASE_URL: `postgres://postgres@127.0.0.1:${databasePort}/postgres` },
    },
  ],
});
