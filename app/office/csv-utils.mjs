export function parseCsv(input) {
  if (typeof input !== "string") throw new TypeError("CSV input must be text.");
  const rows = [];
  let row = [], cell = "", quoted = false, afterQuote = false;
  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i];
    if (quoted) {
      if (ch === '"' && input[i + 1] === '"') { cell += '"'; i += 1; }
      else if (ch === '"') { quoted = false; afterQuote = true; }
      else cell += ch;
      continue;
    }
    if (afterQuote && ch !== "," && ch !== "\r" && ch !== "\n" && ch !== " " && ch !== "\t") {
      throw new Error("Invalid character after a quoted CSV field.");
    }
    if (ch === '"' && cell.length === 0 && !afterQuote) quoted = true;
    else if (ch === "," ) { row.push(cell); cell = ""; afterQuote = false; }
    else if (ch === "\r" || ch === "\n") {
      if (ch === "\r" && input[i + 1] === "\n") i += 1;
      row.push(cell); rows.push(row); row = []; cell = ""; afterQuote = false;
    } else if (!afterQuote || (ch !== " " && ch !== "\t")) cell += ch;
  }
  if (quoted) throw new Error("CSV contains an unterminated quoted field.");
  if (cell.length || row.length || afterQuote) { row.push(cell); rows.push(row); }
  return rows;
}

export function stringifyCsv(rows) {
  return rows.map(row => row.map(value => {
    const text = String(value ?? "");
    return /[",\r\n]/.test(text) ? '"' + text.replace(/"/g, '""') + '"' : text;
  }).join(",")).join("\r\n");
}
