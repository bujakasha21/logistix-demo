// Local PostgreSQL for development (embedded-postgres, real Postgres binaries).
// Run: npm run db — keep the terminal open. Data lives in ../.pgdata
import { existsSync } from "node:fs";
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
await pg.start();
try {
  await pg.createDatabase("logistix");
} catch {
  // database already exists
}
console.log("PostgreSQL running: postgresql://logistix:logistix@localhost:5434/logistix");

const stop = async () => {
  await pg.stop();
  process.exit(0);
};
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
