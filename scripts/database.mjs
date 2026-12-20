import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { localDatabase } from "../cloudflare.config.ts";

const cli = fileURLToPath(
  new URL("../node_modules/cf/bin/cf", import.meta.url),
);
const action = process.argv[2];
if (!["migrate", "seed"].includes(action))
  throw new Error("Expected migrate or seed");

const args =
  action === "migrate"
    ? ["migrations", "apply", localDatabase]
    : [
        "raw",
        localDatabase,
        "--body",
        JSON.stringify({ sql: readFileSync("seed.sql", "utf8") }),
      ];
execFileSync(process.execPath, [cli, "d1", ...args, "--local"], {
  stdio: ["ignore", "inherit", "inherit"],
  env: { ...process.env, CI: "true" },
});
