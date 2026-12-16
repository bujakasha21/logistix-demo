import { randomBytes, randomUUID } from "node:crypto";
import { writeFile } from "node:fs/promises";
import { hashPassword } from "better-auth/crypto";
import { connect, removeE2EUsers } from "./db";

const db = connect();

const WEB = "http://localhost:3000";
const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";
// The e2e runs sign in from their own address, so they never use up anyone else's sign-in tries
// (rateLimit in src/lib/auth.ts); its counter is cleared before each run.
const E2E_IP = "127.0.0.254";

/** A verified account with a password nobody knows, straight in the database (no mail round trip) */
async function createUser(name: string, email: string, password: string) {
  const id = `e2e-${randomUUID()}`;
  await db.query(
    `INSERT INTO "user" (id, name, email, "emailVerified", "createdAt", "updatedAt") VALUES ($1, $2, $3, true, now(), now())`,
    [id, name, email],
  );
  await db.query(
    `INSERT INTO account (id, "accountId", "providerId", "userId", password, "createdAt", "updatedAt")
     VALUES ($1, $2, 'credential', $2, $3, now(), now())`,
    [randomUUID(), id, await hashPassword(password)],
  );
}

/** Signs in like the browser does; saves the cookies for the tests and returns a JWT for the API */
async function signIn(email: string, password: string, file: string) {
  const res = await fetch(`${WEB}/api/auth/sign-in/email`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: WEB, "X-Forwarded-For": E2E_IP },
    body: JSON.stringify({ email, password }),
  });
  if (!res.ok) throw new Error(`Sign-in for ${email}: ${res.status} ${await res.text()}`);
  const cookies = res.headers.getSetCookie().map((c) => {
    const [pair] = c.split(";");
    const at = pair.indexOf("=");
    return { name: pair.slice(0, at), value: pair.slice(at + 1), domain: "localhost", path: "/", expires: -1, httpOnly: true, secure: false, sameSite: "Lax" as const };
  });
  await writeFile(file, JSON.stringify({ cookies, origins: [] }));

  const cookieHeader = cookies.map((c) => `${c.name}=${c.value}`).join("; ");
  const token = await fetch(`${WEB}/api/auth/token`, { headers: { cookie: cookieHeader, "X-Forwarded-For": E2E_IP } }).then((r) => r.json());
  return token.token as string;
}

async function api(token: string, method: string, path: string, body: unknown) {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`${method} ${path}: ${res.status} ${await res.text()}`);
}

export default async function globalSetup() {
  await removeE2EUsers(db); // leftovers from a run that was stopped
  await db.query(`DELETE FROM "rateLimit" WHERE key LIKE $1`, [`${E2E_IP}|%`]);
  await db.query(`DELETE FROM "rateLimit" WHERE key LIKE '%|/delete-user'`);
  const run = Date.now().toString(36);
  const password = randomBytes(18).toString("base64url");
  const customer = { name: "E2E Korisnik", email: `e2e-customer-${run}@logistix.test` };
  const carrier = { name: "E2E Prevoznik", email: `e2e-carrier-${run}@logistix.test` };

  await createUser(customer.name, customer.email, password);
  await createUser(carrier.name, carrier.email, password);

  const customerToken = await signIn(customer.email, password, "e2e/.customer.json");
  await api(customerToken, "POST", "/me/role", { role: "customer" });

  const carrierToken = await signIn(carrier.email, password, "e2e/.carrier.json");
  await api(carrierToken, "POST", "/me/role", { role: "carrier" });
  await api(carrierToken, "POST", "/me/vehicles", { type: "van", name: "E2E kombi", payload_kg: 1200 });
  await api(carrierToken, "PATCH", "/me/carrier-profile", {
    type: "individual",
    display_name: "E2E Prevoznik",
    base_city: "Tuzla",
    base_lat: 44.5384,
    base_lng: 18.6671,
    radius_km: 150,
    services: ["moving", "furniture", "appliances", "construction", "vehicle", "pallets", "waste", "other"],
    setup_step: 4,
  });
  await db.end();
}
