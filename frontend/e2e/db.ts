import { Pool } from "pg";

process.loadEnvFile(".env.local");

/** Each part (setup, test, teardown) opens and closes its own connection */
export const connect = () => new Pool({ connectionString: process.env.DATABASE_URL });

// Every e2e account has this kind of address; deleting them takes the rest along (ON DELETE CASCADE)
export const removeE2EUsers = (db: Pool) => db.query(`DELETE FROM "user" WHERE email LIKE 'e2e-%@logistix.test'`);
