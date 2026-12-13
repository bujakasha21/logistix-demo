// Starts the whole app for development in one terminal: database → migrations → API → web.
//   npm run dev        (from the project root)
// Ctrl+C stops everything; the database last, so it shuts down cleanly.

import { spawn, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import net from "node:net";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const frontend = `${root}frontend`;
const backend = `${root}backend`;
const venv = `${backend}/.venv/bin`;

const PORTS = { db: 5434, api: 8000, web: 3000 };
const COLORS = { db: 35, api: 33, web: 36, dev: 32 };

const say = (name, text) => {
  for (const line of String(text).split("\n")) {
    if (line.trim()) process.stdout.write(`\x1b[${COLORS[name]}m[${name}]\x1b[0m ${line}\n`);
  }
};
const fail = (text) => {
  say("dev", `\x1b[31m${text}\x1b[0m`);
  process.exit(1);
};

/** Resolves true once something accepts connections on the port */
const listening = (port) =>
  new Promise((resolve) => {
    const socket = net.connect(port, "127.0.0.1");
    socket.once("connect", () => (socket.destroy(), resolve(true)));
    socket.once("error", () => resolve(false));
  });

async function waitFor(port, seconds) {
  for (let i = 0; i < seconds * 4; i++) {
    if (await listening(port)) return true;
    await new Promise((r) => setTimeout(r, 250));
  }
  return false;
}

// --- Checks first, so a missing step gets a clear message instead of a 500 later ---
const missing = [
  [`${frontend}/node_modules`, "cd frontend && npm install"],
  [`${frontend}/.env.local`, "cd frontend && cp .env.example .env.local  (pa upiši BETTER_AUTH_SECRET)"],
  [`${venv}/uvicorn`, "cd backend && python3 -m venv .venv && .venv/bin/pip install -r requirements-dev.txt"],
  [`${backend}/.env`, "cd backend && cp .env.example .env"],
].filter(([path]) => !existsSync(path));
if (missing.length) fail(`Nedostaje priprema:\n${missing.map(([, fix]) => `  ${fix}`).join("\n")}`);

for (const name of ["api", "web"]) {
  if (await listening(PORTS[name]))
    fail(`Port ${PORTS[name]} je zauzet (${name} već radi u nekom drugom terminalu?). Ugasi ga pa pokreni ponovo:\n  lsof -nP -iTCP:${PORTS[name]} -sTCP:LISTEN`);
}

const children = [];
let stopping = false;

function run(name, command, args, cwd) {
  const child = spawn(command, args, { cwd, env: { ...process.env, FORCE_COLOR: "1" } });
  child.stdout.on("data", (d) => say(name, d));
  child.stderr.on("data", (d) => say(name, d));
  child.on("exit", (code) => {
    if (!stopping) {
      say("dev", `\x1b[31m${name} se ugasio (kod ${code}), gasim i ostalo.\x1b[0m`);
      stop(1);
    }
  });
  children.push({ name, child });
  return child;
}

async function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  // Web and API first, the database last
  for (const { name, child } of [...children].reverse()) {
    if (child.exitCode !== null) continue;
    say("dev", `gasim ${name}…`);
    child.kill("SIGINT");
    await new Promise((resolve) => {
      const timer = setTimeout(() => (child.kill("SIGKILL"), resolve()), 10_000);
      child.once("exit", () => (clearTimeout(timer), resolve()));
    });
  }
  process.exit(code);
}
process.on("SIGINT", () => stop(0));
process.on("SIGTERM", () => stop(0));

// --- Database: reuse one that already runs, otherwise start it and wait ---
if (await listening(PORTS.db)) {
  say("db", `baza već radi na portu ${PORTS.db}, koristim nju`);
} else {
  run("db", "node", ["scripts/db.mjs"], frontend);
  if (!(await waitFor(PORTS.db, 60))) {
    say("dev", "\x1b[31mBaza se nije podigla za 60 s.\x1b[0m");
    await stop(1);
  }
}

// --- Migrations, so a pulled change never meets an old schema ---
say("dev", "migracije baze…");
const migrate = spawnSync(`${venv}/alembic`, ["upgrade", "head"], { cwd: backend, encoding: "utf8" });
if (migrate.status !== 0) {
  say("dev", migrate.stderr || migrate.stdout);
  say("dev", "\x1b[31mMigracije nisu prošle (vidi iznad).\x1b[0m");
  await stop(1);
}

// Fuel prices for the dashboard, once a day; the app starts anyway if the source is down
const fuel = spawnSync(`${venv}/python`, ["-m", "scripts.fetch_fuel_prices", "--if-stale"], { cwd: backend, encoding: "utf8", timeout: 30_000 });
say("dev", fuel.status === 0 ? `gorivo: ${fuel.stdout.trim()}` : `\x1b[33mgorivo: ${(fuel.stderr || fuel.stdout || "izvor ne odgovara").trim()} (nastavljam)\x1b[0m`);

run("api", `${venv}/uvicorn`, ["app.main:app", "--reload", "--port", String(PORTS.api)], backend);
run("web", "npm", ["run", "dev"], frontend);

if ((await waitFor(PORTS.api, 30)) && (await waitFor(PORTS.web, 60))) {
  say("dev", "\x1b[1mSve radi: http://localhost:3000  (API http://127.0.0.1:8000/docs). Ctrl+C gasi sve.\x1b[0m");
}
