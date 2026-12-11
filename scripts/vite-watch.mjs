import { spawn } from "node:child_process";

process.env.WHEEL_WATCH = "1";

const child = spawn("npx", ["vite", "build", "--watch"], {
  stdio: "inherit",
  shell: true,
});

child.on("exit", (code) => process.exit(code ?? 0));