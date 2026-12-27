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
