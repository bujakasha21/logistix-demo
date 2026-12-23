import { expect, test, type Browser } from "@playwright/test";
import { randomBytes } from "node:crypto";
import sharp from "sharp";
import { connect } from "./db";

const db = connect();

// Screenshots use caret: "initial": hiding the caret puts a style on every input, and before the page
// has hydrated React reports that as an error, whose badge then covers the account button

// The whole path of one job, through the real screens:
// request → offer → agreement in the chat → the job is done → both rate → the ratings are published.

const asUser = (browser: Browser, file: string) => browser.newContext({ storageState: file }).then((c) => c.newPage());
const cargo = `E2E ormar i 5 kutija ${Date.now().toString(36)}`;

const started = new Date();

/** Like a phone's: 12 megapixels, too big for the server, stored lying on its side and with the place in it */
const phonePhoto = async () => {
  const [width, height] = [4032, 3024];
  const photo = await sharp(randomBytes((width / 4) * (height / 4)), { raw: { width: width / 4, height: height / 4, channels: 1 } })
    .resize(width, height)
    .withExif({ IFD3: { GPSLatitudeRef: "N", GPSLatitude: "43/1 51/1 0/1" } })
    .withMetadata({ orientation: 6 })
    .jpeg({ quality: 100 })
    .toBuffer();
  expect(photo.length).toBeGreaterThan(4 * 1024 * 1024);
  return photo;
};

test.afterAll(async () => {
  // The report goes away with its users, but the real admin's bell would keep the line about it
  await db.query(`DELETE FROM notifications WHERE kind IN ('report', 'report_message') AND created_at > $1`, [started]);
  // The finished job now belongs to the shared "deleted user", so it does not go away with the e2e accounts
  // and the demo carriers in the area have heard about it
  await db.query(`DELETE FROM notifications WHERE kind = 'new_ride' AND created_at > $1`, [started]);
  await db.query(`DELETE FROM requests WHERE customer_id = 'deleted-user' AND created_at > $1`, [started]);
  await db.end();
});

test("zahtjev → ponuda → dogovor → ocjene", async ({ browser }) => {
  const customer = await asUser(browser, "e2e/.customer.json");
  const carrier = await asUser(browser, "e2e/.carrier.json");

  // 1. The customer posts a request
  await customer.goto("/dashboard/zahtjevi/novi");
  await customer.getByText("Namještaj", { exact: true }).click();
  await customer.getByLabel("Opis tereta").fill(cargo);
  await customer.getByRole("combobox", { name: "Odakle" }).fill("Tuzla");
  await customer.getByRole("combobox", { name: "Dokle" }).fill("Zenica");
  await customer.getByRole("button", { name: "Koji dani ti odgovaraju?" }).click();
  await customer.getByRole("button", { name: "Sljedećih 7 dana" }).click();
  await customer.getByRole("button", { name: "Objavi zahtjev" }).click();
  await expect(customer).toHaveURL(/\/dashboard\/zahtjevi$/);
  const requestId = await db.query(`SELECT id FROM requests WHERE cargo = $1`, [cargo]).then((r) => r.rows[0].id);

  // 2. The carrier finds it and sends an offer
  // and hears about it in the bell, which leads to it
  await carrier.goto("/dashboard");
  await carrier.getByRole("button", { name: /Obavještenja, 1 nepročitan/ }).click();
  await carrier.screenshot({ caret: "initial", path: "e2e/.results/nova-tura.png" });
  await carrier.getByText("Nova tura: Tuzla → Zenica").click();
  await expect(carrier).toHaveURL(new RegExp(`/dashboard/ture/${requestId}$`));
  await expect(carrier.getByText(cargo)).toBeVisible();
  await carrier.locator("#offer-price").fill("180");
  await carrier.getByRole("button", { name: "Pošalji ponudu" }).click();
  await expect(carrier.getByText("Tvoja ponuda")).toBeVisible();
  const { rows } = await db.query(`SELECT id FROM offers WHERE request_id = $1`, [requestId]);
  const offerId = rows[0].id;

  // New rides by mail can be turned off, and it stays off
  await carrier.goto("/dashboard/profil");
  const mails = carrier.getByRole("switch", { name: /Nove ture i na mail/ });
  await expect(mails).toBeChecked();
  await carrier.getByText("Nove ture i na mail").click();
  await expect(mails).not.toBeChecked();
  await expect(mails).toBeEnabled();
  await carrier.reload();
  await expect(mails).not.toBeChecked();
  await carrier.getByRole("heading", { name: "Obavještenja" }).scrollIntoViewIfNeeded();
  await carrier.screenshot({ caret: "initial", path: "e2e/.results/profil-mail.png" });

  // The side menu folds to icons and stays so after a reload
  const side = carrier.locator("#bocni-meni");
  await carrier.getByRole("button", { name: "Skupi meni" }).click();
  await expect.poll(async () => (await side.boundingBox())!.width).toBe(66);
  await carrier.reload();
  await expect.poll(async () => (await side.boundingBox())!.width).toBe(66);
  await carrier.screenshot({ caret: "initial", path: "e2e/.results/meni-skupljen.png" });
  await carrier.getByRole("button", { name: "Proširi meni" }).click();
  await side.getByRole("button", { name: /^Nalog:/ }).click();
  await expect(side.getByRole("menuitem", { name: "Profil" })).toBeInViewport({ ratio: 1 });
  await carrier.keyboard.press("Escape");

  // An empty drive shows the requests on the way
  await carrier.goto("/dashboard/ture?prikaz=povratak");
  await carrier.getByLabel("Odakle").fill("Tuzla");
  await carrier.getByLabel("Dokle").fill("Zenica");
  await carrier.getByLabel("Dokle").press("Escape");
  await carrier.getByRole("button", { name: "Kada voziš" }).click();
  await carrier.getByRole("button", { name: "Sljedećih 7 dana" }).click();
  await carrier.getByRole("button", { name: "Najavi vožnju" }).click();
  const drive = carrier.getByRole("region", { name: "Tuzla do Zenica" });
  await expect(drive.locator(`a[href="/dashboard/ture/${requestId}"]`)).toHaveCount(1);
  await carrier.screenshot({ caret: "initial", path: "e2e/.results/prazna-voznja.png", fullPage: true });
  await carrier.setViewportSize({ width: 390, height: 800 });
  await carrier.waitForTimeout(400);
  expect(await carrier.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
  await carrier.screenshot({ caret: "initial", path: "e2e/.results/prazna-voznja-mobil.png", fullPage: true });
  await carrier.setViewportSize({ width: 1280, height: 720 });
  await drive.getByRole("button", { name: "Obriši vožnju Tuzla do Zenica" }).click();
  await expect(drive).toHaveCount(0);

  // 3. The customer sees the offer in the bell
  await customer.goto("/dashboard");
  await customer.getByRole("button", { name: /Obavještenja, 1 nepročitan/ }).click();
  await expect(customer.getByText("Nova ponuda: 180 KM")).toBeVisible();
  // Opening it is reading it: the count is gone now and after a reload
  await expect(customer.getByRole("button", { name: "Obavještenja", exact: true })).toBeVisible();
  await expect.poll(() => db.query(`SELECT count(*)::int AS n FROM notifications WHERE read_at IS NULL AND link = $1`, [`/dashboard/zahtjevi/${requestId}`]).then((r) => r.rows[0].n)).toBe(0);
  await customer.reload();
  await expect(customer.getByRole("button", { name: "Obavještenja", exact: true })).toBeVisible();

  // 4. In the chat the carrier proposes a day and price, the customer confirms
  await carrier.goto(`/dashboard/poruke/${offerId}`);
  await carrier.getByRole("button", { name: "Dogovori se" }).click();
  await carrier.locator("input[name=proposal-day]").first().check({ force: true });
  await carrier.locator("#proposal-price").fill("170");
  await carrier.getByRole("button", { name: "Pošalji na potvrdu" }).click();
  // One waiting proposal: the carrier now waits for the answer
  await expect(carrier.getByText("Tvoj prijedlog dogovora")).toBeVisible();
  await expect(carrier.getByRole("button", { name: "Dogovori se" })).toHaveCount(0);

  await customer.goto(`/dashboard/poruke/${offerId}`);
  // Beside the chat: who the carrier is
  await expect(customer.getByRole("complementary", { name: "Prevoznik" }).getByText("Pogledaj profil")).toBeVisible();
  // The customer could also refuse; it asks first
  await customer.getByRole("button", { name: "Odbij ponudu" }).click();
  await expect(customer.getByRole("button", { name: "Da, odbij" })).toBeVisible();
  await customer.getByRole("button", { name: "Odustani" }).click();

  // Many messages: each one sent is in view at the end of the panel, and the page itself does not move
  await customer.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  const pageTop = () => customer.evaluate(() => window.scrollY);
  const top = await pageTop();
  for (let i = 1; i <= 9; i++) {
    await customer.locator("#message").fill(`Poruka broj ${i}`);
    await customer.locator("#message").press("Enter");
    await expect(customer.getByText(`Poruka broj ${i}`, { exact: true })).toBeInViewport({ ratio: 1 });
  }
  await expect(customer.getByText("Šalje se")).toHaveCount(0);
  await expect(customer.getByText("Poruka broj 9", { exact: true })).toHaveCount(1);
  await expect(customer.getByText("Poruka broj 9", { exact: true })).toBeInViewport({ ratio: 1 });
  expect(await pageTop()).toBe(top);
  await customer.screenshot({ caret: "initial", path: "e2e/.results/razgovor.png" });

  await customer.getByRole("button", { name: "Potvrđujem dogovor" }).click();
  await expect(customer.getByText(/Dogovoreno/).first()).toBeVisible();
  const agreed = await db.query(`SELECT status, price_km FROM offers WHERE id = $1`, [offerId]);
  expect(agreed.rows[0]).toEqual({ status: "accepted", price_km: 170 });

  // 5. The day of the job passes (moved back in the database; the app has no clock to wind)
  await db.query(`UPDATE offers SET agreed_date = current_date - 1 WHERE id = $1`, [offerId]);

  // 6. Both rate; the first rating stays hidden until the other side rates too
  await customer.goto("/dashboard/ocjene");
  await customer.getByText("Da, obavljen je").click();
  await customer.getByLabel("5 od 5", { exact: false }).check({ force: true });
  await customer.getByRole("button", { name: "Pošalji ocjenu" }).click();

  await carrier.goto("/dashboard/ocjene");
  await carrier.getByText("Da, obavljen je").click();
  await carrier.getByLabel("4 od 5", { exact: false }).check({ force: true });
  await carrier.getByRole("button", { name: "Pošalji ocjenu" }).click();

  const ratings = () => db.query(`SELECT rating FROM reviews WHERE offer_id = $1 ORDER BY rating`, [offerId]).then((r) => r.rows);
  await expect.poll(ratings).toEqual([{ rating: 4 }, { rating: 5 }]);
  // Both have rated, so both hear the ratings are out
  await customer.goto("/dashboard");
  await customer.getByRole("button", { name: /Obavještenja/ }).click();
  await expect(customer.getByText("Ocjene su objavljene")).toBeVisible();

  // 7. The customer reports the carrier from the conversation
  await customer.goto(`/dashboard/poruke/${offerId}`);
  await customer.getByRole("button", { name: "Prijavi prevoznika" }).click();
  await customer.getByText("Nešto drugo", { exact: true }).click();
  await customer.getByLabel("Šta se desilo?").fill("E2E prijava");
  await customer.getByRole("button", { name: "Pošalji prijavu" }).click();
  await expect(customer.getByText("Prijava je poslana administratoru", { exact: false })).toBeVisible();
  const reports = await db.query(`SELECT status, reason FROM reports WHERE offer_id = $1`, [offerId]);
  expect(reports.rows).toEqual([{ status: "open", reason: "other" }]);

  // They add a picture as evidence; the admin asks back (no admin account here, so straight into the database)
  await customer.getByRole("link", { name: "Dodaj slike kao dokaz" }).click();
  await customer.getByLabel("Slike uz poruku", { exact: true }).setInputFiles({ name: "IMG_0001.jpg", mimeType: "image/jpeg", buffer: await phonePhoto() });
  await expect(customer.getByRole("button", { name: "Ukloni sliku" })).toBeVisible();
  await customer.locator("#message").fill("Evo slike oglasa");
  await customer.getByRole("button", { name: "Pošalji poruku" }).click();
  const sent = customer.getByRole("list", { name: "Poruke" }).getByRole("link");
  await expect(sent).toHaveCount(1);
  await expect(customer.locator("#message")).toHaveValue("");
  // Only the two ends of the conversation can open the picture
  const photo = (await sent.getAttribute("href"))!;
  const stored = await customer.request.get(photo);
  expect(stored.status()).toBe(200);
  // The browser made it smaller, turned it the right way up and left out where it was taken
  const bytes = await stored.body();
  const meta = await sharp(bytes).metadata();
  expect([meta.width, meta.height, meta.exif]).toEqual([1800, 2400, undefined]);
  expect(bytes.length).toBeLessThan(4 * 1024 * 1024);
  expect((await carrier.request.get(photo)).status()).toBe(404);
  await db.query(`INSERT INTO report_messages (report_id, person_id, from_admin, body) SELECT id, reporter_id, true, 'Kad se to desilo?' FROM reports WHERE offer_id = $1`, [offerId]);
  await customer.goto("/dashboard/prijave");
  await expect(customer.getByText("Čeka tvoj odgovor")).toBeVisible();
  await customer.setViewportSize({ width: 390, height: 800 });
  await customer.getByRole("link", { name: /Prijava: / }).click();
  await expect(customer.getByText("Kad se to desilo?")).toBeVisible();
  await customer.screenshot({ caret: "initial", path: "e2e/.results/prijava-mobil.png" });
  await customer.setViewportSize({ width: 1280, height: 720 });
  await customer.goto(`/dashboard/poruke/${offerId}`);

  // A long message being typed, or sent, wraps inside the column instead of widening it
  const column = async () => (await customer.locator("form", { has: customer.locator("#message") }).boundingBox())!.width;
  const width = await column();
  await customer.locator("#message").fill(`Ormar je na trećem spratu bez lifta i treba ga rastaviti prije nošenja. ${"dugarijec".repeat(30)}`);
  expect(await column()).toBe(width);
  await customer.getByRole("button", { name: "Pošalji poruku" }).click();
  await expect(customer.locator("#message")).toHaveValue("");
  expect(await column()).toBe(width);

  // 8. The customer deletes their account: the link from the mail, then the button; the carrier keeps the job
  const customerId = await db.query(`SELECT customer_id FROM requests WHERE id = $1`, [requestId]).then((r) => r.rows[0].customer_id);
  await customer.goto("/dashboard/profil");
  await customer.getByRole("button", { name: "Pošalji link za brisanje" }).click();
  await expect(customer.getByText("Poslali smo link", { exact: false })).toBeVisible();
  const mailed = await db.query(`SELECT identifier FROM verification WHERE value = $1`, [customerId]);
  const token = mailed.rows[0].identifier.replace("delete-account-", "");
  await customer.goto(`/dashboard/profil/obrisi?token=pogresan`);
  await customer.getByRole("button", { name: "Obriši nalog zauvijek" }).click();
  await expect(customer.getByText("Link je istekao", { exact: false })).toBeVisible();
  await customer.goto(`/dashboard/profil/obrisi?token=${token}`);
  await customer.getByRole("button", { name: "Obriši nalog zauvijek" }).click();
  await expect(customer.getByText("Nalog je obrisan.")).toBeVisible();
  expect((await db.query(`SELECT 1 FROM "user" WHERE id = $1`, [customerId])).rowCount).toBe(0);
  await customer.goto("/dashboard");
  await expect(customer).toHaveURL(/\/prijava/);

  await carrier.goto(`/dashboard/poruke/${offerId}`);
  await expect(carrier.getByText("Korisnik je obrisao nalog.")).toBeVisible();
  await expect(carrier.getByText("Obrisan korisnik").first()).toBeVisible();
  await carrier.screenshot({ caret: "initial", path: "e2e/.results/obrisan-razgovor.png" });
});
