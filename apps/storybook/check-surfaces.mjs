import assert from "node:assert/strict";

export async function checkSurfaces(page, base) {
  const canvas = page.frameLocator("#storybook-preview-iframe");
  const open = async name => {
    await page.goto(base + "/?path=/story/software-engineering-surfaces--" + name);
    await page.getByRole("button", { name: "Surfaces", exact: true }).last().click();
    await page.getByLabel("Terminal dimensions").waitFor({ timeout: 12000 });
  };
  await open("coverage");
  const image = page.getByRole("img", { name: /Recorded Tern/ });
  await canvas.getByRole("button", { name: "resolve.ts", pressed: true, exact: true }).waitFor();
  await page.waitForFunction(() => document.querySelector('img[src*="/selected-"]')?.naturalWidth === 480);
  await page.getByLabel("Tern width").selectOption("320");
  await page.waitForFunction(() => document.querySelector('img[src*="/selected-narrow-"]')?.naturalWidth === 320);
  await page.getByLabel("Terminal dimensions").selectOption("80");
  await page.getByText(/> resolve.ts.*63\/75.*84%/).first().waitFor();
  await page.getByRole("tab", { name: /Controls/ }).click();
  await page.locator("#control-fixture").selectOption({ label: "missing" });
  await canvas.getByText("Coverage unavailable").waitFor();
  await page.getByRole("tab", { name: "Surfaces" }).click();
  await page.waitForFunction(() => document.querySelector('img[src*="/missing-"]')?.naturalWidth > 0);
  assert.equal(await page.getByText(/184\/200/).count(), 0);

  await open("install");
  const slider = canvas.getByRole("slider");
  await slider.fill("95");
  await canvas.getByText("19 / 23").waitFor();
  for (const n of [19, 18, 17, 16]) {
    await image.waitFor();
    await page.waitForFunction(i => document.querySelector('img[src*="/maven-' + i + '-"]')?.naturalWidth > 0, n);
    await canvas.getByRole("button", { name: "Previous event" }).click();
  }
  await slider.fill("22");
  await page.getByText(/no recording for these inputs/).waitFor();
  assert.equal(await image.count(), 0);
}
