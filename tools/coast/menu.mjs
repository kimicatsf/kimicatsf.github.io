export const ready = () => window.club.load >= 1 || window.club.failed;
export async function open(page) {
  await page.evaluate(async () => {
    window.club = (await import(document.querySelector('#circuit-app').src)).game;
  });
}
export async function action(page, which) {
  const id = page.locator('[data-act="' + which + '"]:visible').first();
  await id.click({ timeout: 5000 });
}
export async function wait(page, forScene) {
  await page.waitForFunction((name) => window.club.scene === name, forScene, { timeout: 9000 });
}
