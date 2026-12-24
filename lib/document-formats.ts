import { Document, HeadingLevel, Packer, Paragraph, TextRun } from "docx";
import { jsPDF } from "jspdf";
import html2canvas from "html2canvas";

function htmlToBlocks(html: string): Paragraph[] {
  const parsed = new DOMParser().parseFromString(html, "text/html");
  const blocks: Paragraph[] = [];
  const inlineRuns = (node: Node, style: { bold?: boolean; italic?: boolean; underline?: boolean } = {}): TextRun[] => {
    if (node.nodeType === Node.TEXT_NODE) {
      const value = node.textContent ?? "";
      return value ? [new TextRun({ text: value, bold: style.bold, italics: style.italic, underline: style.underline ? { type: "single" } : undefined })] : [];
    }
    if (!(node instanceof HTMLElement)) return [];
    const next = { bold: style.bold || node.tagName === "B" || node.tagName === "STRONG", italic: style.italic || node.tagName === "I" || node.tagName === "EM", underline: style.underline || node.tagName === "U" };
    if (node.tagName === "BR") return [new TextRun({ break: 1 })];
    return Array.from(node.childNodes).flatMap(child => inlineRuns(child, next));
  };
  const walkBlock = (node: Node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      const value = node.textContent?.trim();
      if (value) blocks.push(new Paragraph({ text: value }));
      return;
    }
    if (!(node instanceof HTMLElement)) return;
    if (/^H[1-3]$/.test(node.tagName)) {
      const value = node.innerText.trim();
      if (value) blocks.push(new Paragraph({ text: value, heading: node.tagName === "H1" ? HeadingLevel.HEADING_1 : node.tagName === "H2" ? HeadingLevel.HEADING_2 : HeadingLevel.HEADING_3 }));
      return;
    }
    if (node.tagName === "P") { blocks.push(new Paragraph({ children: inlineRuns(node), spacing: { after: 140 } })); return; }
    if (node.tagName === "LI") { blocks.push(new Paragraph({ children: [new TextRun({ text: "• " }), ...inlineRuns(node)], spacing: { after: 100 } })); return; }
    if (node.tagName === "TABLE") {
      Array.from(node.querySelectorAll("tr")).forEach(row => blocks.push(new Paragraph({ text: Array.from(row.querySelectorAll("th,td")).map(cell => cell.textContent?.trim() ?? "").join("   |   ") })));
      return;
    }
    if (node.tagName === "BR") { blocks.push(new Paragraph({ text: "" })); return; }
    Array.from(node.childNodes).forEach(walkBlock);
    if (["DIV", "UL", "OL"].includes(node.tagName)) blocks.push(new Paragraph({ text: "" }));
  };
  Array.from(parsed.body.childNodes).forEach(walkBlock);
  return blocks.length ? blocks : [new Paragraph({ text: parsed.body.innerText || " " })];
}

export async function exportDocx(html: string, filename: string) {
  const doc = new Document({ sections: [{ properties: {}, children: htmlToBlocks(html) }] });
  const blob = await Packer.toBlob(doc);
  download(blob, filename.replace(/\.(docx|doc)$/i, "") + ".docx");
}

export async function exportPdf(element: HTMLElement, filename: string, paper: string, orientation: "portrait" | "landscape") {
  const canvas = await html2canvas(element, { scale: 2, backgroundColor: "#ffffff", useCORS: true, logging: false });
  const pdf = new jsPDF({ orientation, unit: "mm", format: paper.toLowerCase(), compress: true });
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const margin = 12;
  const usableWidth = pageWidth - margin * 2;
  const usableHeight = pageHeight - margin * 2;
  const pxPerPage = Math.floor(canvas.width * usableHeight / usableWidth);
  let y = 0;
  while (y < canvas.height) {
    const sliceHeight = Math.min(pxPerPage, canvas.height - y);
    const slice = document.createElement("canvas");
    slice.width = canvas.width;
    slice.height = sliceHeight;
    const ctx = slice.getContext("2d");
    if (!ctx) throw new Error("PDF canvas context unavailable");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, slice.width, slice.height);
    ctx.drawImage(canvas, 0, y, canvas.width, sliceHeight, 0, 0, canvas.width, sliceHeight);
    if (y) pdf.addPage();
    pdf.addImage(slice.toDataURL("image/jpeg", 0.92), "JPEG", margin, margin, usableWidth, sliceHeight * usableWidth / canvas.width, undefined, "FAST");
    y += sliceHeight;
  }
  pdf.save(filename.replace(/\.(pdf|docx|doc)$/i, "") + ".pdf");
}

export async function importDocx(file: File): Promise<string> {
  const imported = await import("mammoth/mammoth.browser");
  const mammoth = ("default" in imported && imported.default ? imported.default : imported) as typeof import("mammoth/mammoth.browser");
  if (typeof mammoth.convertToHtml !== "function") throw new Error("DOCX parser did not load correctly");
  const result = await mammoth.convertToHtml({ arrayBuffer: await file.arrayBuffer() });
  return result.value || "<p></p>";
}

export async function importPdf(file: File): Promise<string> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  // Explicitly configure the bundled worker for desktop and mobile browsers.
  pdfjs.GlobalWorkerOptions.workerSrc = new URL(
    "pdfjs-dist/legacy/build/pdf.worker.mjs",
    import.meta.url,
  ).toString();
  const data = new Uint8Array(await file.arrayBuffer());
  const pdf = await pdfjs.getDocument({ data, useWorkerFetch: false }).promise;
  const pages: string[] = [];
  for (let index = 1; index <= pdf.numPages; index++) {
    const page = await pdf.getPage(index);
    const text = await page.getTextContent();
    pages.push("<p>" + escapeHtml(text.items.map(item => ("str" in item ? item.str : "")).join(" ")) + "</p>");
  }
  return pages.join("") || "<p>PDF-এ extract করা যায় এমন text পাওয়া যায়নি। Scanned PDF-এর OCR এখনো নেই।</p>";
}

function escapeHtml(value: string) { return value.replace(/[&<>"]/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[char]!)); }
function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}
