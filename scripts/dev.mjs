import { spawn } from "node:child_process";

async function run() {
  console.log("[wheel] Dev: Vite build --watch + Neutralino (loads /dist/, not localhost)\n");

  await new Promise((resolve, reject) => {
    const build = spawn("npx", ["vite", "build"], {
      stdio: "inherit",
      shell: true,
    });
    build.on("exit", (code) =>
      code === 0 ? resolve() : reject(new Error("Initial vite build failed")),
    );
  });

  const child = spawn(
    "npx",
    [
      "concurrently",
      "-k",
      `"node scripts/vite-watch.mjs"`,
      `"node scripts/delay-before-neu.mjs"`,
    ],
    { stdio: "inherit", shell: true },
  );

  child.on("exit", (code) => process.exit(code || 0));
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});