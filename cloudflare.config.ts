import { bindings, defineConfig } from "cf/config";

export const localDatabase = "00000000-0000-4000-8000-000000000000";

export default defineConfig({
  worker: {
    name: "slaims",
    compatibilityDate: "2026-12-16",
    entrypoint: "./worker/index.ts",
    assets: {
      notFoundHandling: "single-page-application",
      runWorkerFirst: ["/api", "/api/*"],
    },
    env: { DB: bindings.d1({ id: localDatabase }) },
  },
});
