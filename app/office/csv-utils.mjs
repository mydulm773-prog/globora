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
    else if (ch === ",") { row.push(cell); cell = ""; afterQuote = false; }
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

const isValidDate = value => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
};

export function buildCsvImportRecords(parsed, columns, userId, tableId, maxRows = 1000) {
  if (!Array.isArray(parsed) || parsed.length < 2) throw new Error("CSV must contain a header and at least one data row.");
  if (!Array.isArray(columns) || !columns.length) throw new Error("This table has no valid columns.");
  const headers = parsed[0].map(header => String(header ?? "").trim());
  if (headers.some(header => !header)) throw new Error("CSV contains an empty column name.");
  if (new Set(headers.map(header => header.toLowerCase())).size !== headers.length) throw new Error("CSV contains duplicate column names.");
  const byName = new Map(columns.map(column => [column.name.toLowerCase(), column]));
  const unknown = headers.filter(header => !byName.has(header.toLowerCase()));
  if (unknown.length) throw new Error("Add these columns to the table first: " + unknown.join(", "));
  const mappedColumns = headers.map(header => byName.get(header.toLowerCase()));
  const records = [];
  for (let index = 1; index < parsed.length; index += 1) {
    const values = parsed[index];
    if (values.length !== headers.length) {
      throw new Error("CSV row " + (index + 1) + " has " + values.length + " fields; expected " + headers.length + ".");
    }
    if (values.every(value => String(value ?? "").trim() === "")) continue;
    const rowData = {};
    mappedColumns.forEach((column, columnIndex) => {
      const original = String(values[columnIndex] ?? "");
      const raw = original.trim();
      let value = column.type === "text" ? original : raw;
      if (column.type === "number") {
        if (raw === "") value = null;
        else {
          const number = Number(raw);
          if (!Number.isFinite(number)) throw new Error("CSV row " + (index + 1) + ", column " + column.name + " must be a valid number.");
          value = number;
        }
      } else if (column.type === "date") {
        if (raw !== "" && !isValidDate(raw)) throw new Error("CSV row " + (index + 1) + ", column " + column.name + " must use a valid YYYY-MM-DD date.");
      } else if (column.type === "boolean") {
        const normalized = raw.toLowerCase();
        if (["true", "1", "yes"].includes(normalized)) value = true;
        else if (["false", "0", "no", ""].includes(normalized)) value = false;
        else throw new Error("CSV row " + (index + 1) + ", column " + column.name + " must be true/false, yes/no, or 1/0.");
      }
      rowData[column.name] = value;
    });
    records.push({ user_id: userId, table_id: tableId, row_data: rowData });
    if (records.length > maxRows) throw new Error("CSV import is limited to " + maxRows + " non-empty rows per import to keep the operation atomic.");
  }
  if (!records.length) throw new Error("CSV contains no non-empty data rows.");
  return records;
}
