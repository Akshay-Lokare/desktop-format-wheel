import { spawn } from "node:child_process";
import { chmodSync, existsSync } from "node:fs";
import { platform } from "node:os";
import { join } from "node:path";

const binary =
  platform() === "win32"
    ? join("bin", "neutralino-win_x64.exe")
    : platform() === "darwin"
      ? join("bin", "neutralino-mac_universal")
      : join("bin", "neutralino-linux_x64");

if (!existsSync(binary)) {
  console.error(`[wheel] Missing ${binary} — run: npm run neu:update`);
  process.exit(1);
}

if (platform() !== "win32") {
  try {
    chmodSync(binary, 0o755);
  } catch {
    /* ignore */
  }
}

/** Do not pass --neu-dev-extension — it crashes some Windows setups (exit 150) with Vite URLs. */
const args = ["--load-dir-res", "--path=.", "--export-auth-info", "--url=/"];

console.log(`[wheel] Starting ${binary} ${args.join(" ")}\n`);

const child = spawn(binary, args, { stdio: "inherit", shell: false });

child.on("exit", (code) => {
  process.exit(code ?? 0);
});