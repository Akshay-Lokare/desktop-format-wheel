import { existsSync } from "node:fs";
import { join } from "node:path";
import { spawn } from "node:child_process";

const index = join("dist", "index.html");

const deadline = Date.now() + 30_000;
while (!existsSync(index) && Date.now() < deadline) {
  await new Promise((r) => setTimeout(r, 50));
}
if (!existsSync(index)) {
  console.error("[wheel] dist/index.html missing — run vite build first");
  process.exit(1);
}

// Let the first watch rebuild finish without racing Neutralino startup.
await new Promise((r) => setTimeout(r, 800));

const child = spawn("node", ["scripts/run-neutralino.mjs"], {
  stdio: "inherit",
  shell: false,
});

child.on("exit", (code) => process.exit(code ?? 0));