import react from "@vitejs/plugin-react";
import { cloudflare } from "@cloudflare/vite-plugin";
import { defineConfig } from "vite";

export default defineConfig(({ command, mode, isPreview }) => ({
  plugins: [react(), cloudflare({ remoteBindings: false })],
  define: {
    __SLAIMS_LOCAL_DEMO__: JSON.stringify(
      command === "serve" && mode === "development" && !isPreview,
    ),
  },
  server: {
    host: "127.0.0.1",
    port: 5173,
    strictPort: true,
    fs: {
      deny: [
        ".env",
        ".env.*",
        "*.{crt,pem,key,p12,pfx,cer,der}",
        ".npmrc",
        ".yarnrc.yml",
        "**/.git/**",
        ".dev.vars*",
        "*.sql",
        "**/{.cloudflare,.cache,design,output,docs,tests}/**",
      ],
    },
  },
  preview: { host: "127.0.0.1", port: 4173, strictPort: true },
}));
