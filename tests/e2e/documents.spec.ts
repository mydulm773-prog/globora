import { test, expect } from "@playwright/test";

test("Documents editor supports autosave and real file downloads", async ({ page }) => {
  await page.goto("/documents");
  await expect(page.locator('[contenteditable="true"]')).toBeVisible();
  const editor = page.locator('[contenteditable="true"]');
  await editor.fill("GLOBORA automated document test — বাংলা পরীক্ষা");
  await expect.poll(async () => page.evaluate(() => Object.keys(localStorage).some(k => k.startsWith("globora:documents:autosave")))).toBe(true);

  const docxPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: /Word DOCX/i }).click();
  const docx = await docxPromise;
  expect(docx.suggestedFilename()).toMatch(/\.docx$/i);

  const pdfPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: /Export PDF/i }).click();
  const pdf = await pdfPromise;
  expect(pdf.suggestedFilename()).toMatch(/\.pdf$/i);
});
