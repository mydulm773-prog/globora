import { test, expect } from "@playwright/test";
import { jsPDF } from "jspdf";

test("Documents editor supports autosave, DOCX/PDF export and import", async ({ page }) => {
  await page.goto("/documents");
  await expect(page.locator('[contenteditable="true"]')).toBeVisible();
  const editor = page.locator('[contenteditable="true"]');
  await editor.fill("GLOBORA automated document test — বাংলা পরীক্ষা");
  await expect.poll(async () => page.evaluate(() => Object.keys(localStorage).some(k => k.startsWith("globora:documents:autosave")))).toBe(true);

  const docxPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: /Word DOCX/i }).click();
  const docx = await docxPromise;
  expect(docx.suggestedFilename()).toMatch(/\.docx$/i);
  const docxPath = await docx.path();
  expect(docxPath).toBeTruthy();
  const docxBytes = await import("node:fs/promises").then(fs => fs.readFile(docxPath!));
  expect(docxBytes.subarray(0, 2).toString()).toBe("PK");
  await page.locator('input[type="file"]').setInputFiles(docxPath!);
  await expect(editor).toContainText("GLOBORA automated document test");

  const pdfPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: /Export PDF/i }).click();
  const pdf = await pdfPromise;
  expect(pdf.suggestedFilename()).toMatch(/\.pdf$/i);
  const pdfPath = await pdf.path();
  expect(pdfPath).toBeTruthy();
  const pdfBytes = await import("node:fs/promises").then(fs => fs.readFile(pdfPath!));
  expect(pdfBytes.subarray(0, 5).toString()).toBe("%PDF-");

  const fixture = new jsPDF();
  fixture.text("GLOBORA PDF import fixture", 12, 18);
  const buffer = Buffer.from(fixture.output("arraybuffer"));
  await page.locator('input[type="file"]').setInputFiles({ name: "fixture.pdf", mimeType: "application/pdf", buffer });
  await expect(editor).toContainText("GLOBORA PDF import fixture");
});
