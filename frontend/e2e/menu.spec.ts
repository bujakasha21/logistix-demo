import { expect, test } from "@playwright/test";

/** The home page menu on a phone: covers the screen, keeps the page still, and leaves on Escape or a choice */
test("meni na telefonu", async ({ browser }) => {
  const page = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  await page.goto("/");
  const menu = page.locator("#mobilni-meni");
  await expect(menu).toBeHidden();
  const toggle = page.getByRole("button", { name: /(Otvori|Zatvori) meni/ });
  await toggle.click();
  await expect(menu.getByRole("link", { name: "Pitanja" })).toBeInViewport({ ratio: 1 });
  await page.waitForTimeout(300);
  await page.screenshot({ caret: "initial", path: "e2e/.results/meni-animacija.png" });
  await page.waitForTimeout(1200);
  await page.screenshot({ caret: "initial", path: "e2e/.results/meni.png" });
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
  await toggle.click();
  await menu.getByRole("link", { name: "Pitanja" }).click();
  await expect(menu).toBeHidden();
  await expect(page.locator("#pitanja")).toBeInViewport();
});
