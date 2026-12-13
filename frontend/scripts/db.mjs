// Local PostgreSQL for development (embedded-postgres, real Postgres binaries).
// Run: npm run db — keep the terminal open. Data lives in ../.pgdata
import { existsSync, readFileSync, rmSync } from "node:fs";
import EmbeddedPostgres from "embedded-postgres";

const databaseDir = new URL("../../.pgdata", import.meta.url).pathname;
const pg = new EmbeddedPostgres({
  databaseDir,
  user: "logistix",
  password: "logistix",
  port: 5434,
  persistent: true,
  // UTF8, otherwise initdb creates SQL_ASCII and breaks č/ć/š/ž/đ
  initdbFlags: ["--encoding=UTF8", "--locale=C"],
});

if (!existsSync(databaseDir)) await pg.initialise();

// A run that was killed (closed terminal) leaves postmaster.pid behind and Postgres refuses to start.
// If the process it names is gone, the file is stale and safe to remove.
const pidFile = `${databaseDir}/postmaster.pid`;
function staleLock() {
  if (!existsSync(pidFile)) return false;
  const pid = Number(readFileSync(pidFile, "utf8").split("\n")[0]);
  try {
    process.kill(pid, 0);
    return false; // still running: another `npm run db` has the database
  } catch {
    return true;
  }
}
if (staleLock()) {
  console.log("Uklanjam zaostali postmaster.pid od prethodnog naglog gašenja.");
  rmSync(pidFile);
}
try {
  await pg.start();
} catch (error) {
  console.error(
    existsSync(pidFile)
      ? "Baza već radi u drugom terminalu (port 5434). Koristi nju ili je ugasi."
      : `Baza nije pokrenuta: ${error.message ?? error}`,
  );
  process.exit(1);
}

// Create the database on the first run only (CREATE on an existing one logs an error)
const client = pg.getPgClient();
await client.connect();
const { rowCount } = await client.query("SELECT 1 FROM pg_database WHERE datname = 'logistix'");
await client.end();
if (!rowCount) await pg.createDatabase("logistix");
console.log("PostgreSQL running: postgresql://logistix:logistix@localhost:5434/logistix");

const stop = async () => {
  await pg.stop();
  process.exit(0);
};
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
