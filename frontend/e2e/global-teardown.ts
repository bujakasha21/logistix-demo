import { connect, removeE2EUsers } from "./db";

export default async function globalTeardown() {
  const db = connect();
  await removeE2EUsers(db);
  await db.end();
}
