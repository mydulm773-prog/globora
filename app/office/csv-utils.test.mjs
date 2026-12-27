import test from "node:test";
import assert from "node:assert/strict";
import { parseCsv, stringifyCsv } from "./csv-utils.mjs";

test("parses commas and escaped quotes inside quoted cells", () => {
  assert.deepEqual(parseCsv('name,notes\r\nA,"tea, coffee"\r\nB,"said ""hello"""'), [
    ["name", "notes"], ["A", "tea, coffee"], ["B", 'said "hello"']
  ]);
});

test("preserves newlines inside quoted cells and CRLF rows", () => {
  assert.deepEqual(parseCsv('name,notes\r\nA,"line one\r\nline two"\r\nB,done'), [
    ["name", "notes"], ["A", "line one\r\nline two"], ["B", "done"]
  ]);
});

test("round trips empty fields and trailing empty columns", () => {
  const rows = [["a", "", "c"], ["", "value", ""]];
  assert.deepEqual(parseCsv(stringifyCsv(rows)), rows);
});

test("rejects unterminated quoted fields", () => {
  assert.throws(() => parseCsv('name,notes\nA,"unfinished'), /unterminated/i);
});

import { buildCsvImportRecords } from "./csv-utils.mjs";

const schema = [
  { name: "Name", type: "text" },
  { name: "Amount", type: "number" },
  { name: "Due", type: "date" },
  { name: "Paid", type: "boolean" }
];

test("maps typed CSV values to schema types", () => {
  assert.deepEqual(buildCsvImportRecords([
    ["Name", "Amount", "Due", "Paid"],
    ["Invoice", "12.5", "2026-12-27", "yes"]
  ], schema, "user-1", "table-1"), [{
    user_id: "user-1", table_id: "table-1",
    row_data: { Name: "Invoice", Amount: 12.5, Due: "2026-12-27", Paid: true }
  }]);
});

test("rejects rows with missing or extra fields before writing", () => {
  assert.throws(() => buildCsvImportRecords([
    ["Name", "Amount"], ["Only one"]
  ], schema, "user-1", "table-1"), /expected 2 fields/i);
  assert.throws(() => buildCsvImportRecords([
    ["Name", "Amount"], ["A", "2", "extra"]
  ], schema, "user-1", "table-1"), /expected 2 fields/i);
});

test("rejects invalid number, date, and boolean values", () => {
  assert.throws(() => buildCsvImportRecords([["Amount"], ["NaN"]], schema, "u", "t"), /valid number/i);
  assert.throws(() => buildCsvImportRecords([["Due"], ["2026-02-30"]], schema, "u", "t"), /valid YYYY-MM-DD/i);
  assert.throws(() => buildCsvImportRecords([["Paid"], ["sometimes"]], schema, "u", "t"), /true\/false/i);
});

test("accepts blank typed cells and skips completely empty rows", () => {
  assert.deepEqual(buildCsvImportRecords([
    ["Name", "Amount", "Due", "Paid"], ["", "", "", ""], ["Blank values", "", "", ""]
  ], schema, "u", "t"), [{
    user_id: "u", table_id: "t",
    row_data: { Name: "Blank values", Amount: null, Due: "", Paid: false }
  }]);
});

test("enforces the atomic import row limit", () => {
  assert.throws(() => buildCsvImportRecords([["Name"], ["A"], ["B"]], schema, "u", "t", 1), /limited to 1/i);
});
