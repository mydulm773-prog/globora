import test from "node:test";
import assert from "node:assert/strict";
import formulas from "./formulas.js";
const { evaluateCell } = formulas;

const grid = { A1: "2", B1: "3", A2: "4", B2: "5", C1: "=A1+B1", C2: "=A1*B2" };
test("calculates arithmetic and cell references", () => {
  assert.equal(evaluateCell(grid, "C1"), "5");
  assert.equal(evaluateCell(grid, "C2"), "10");
  assert.equal(evaluateCell({ Z1: "7", AA1: "=Z1*2" }, "AA1"), "14");
});
test("calculates ranges across columns and skips blank cells", () => {
  assert.equal(evaluateCell({ A1: "2", A3: "4", B1: "=SUM(A1:A3)" }, "B1"), "6");
  assert.equal(evaluateCell({ A1: "2", A3: "4", B1: "=COUNT(A1:A3)" }, "B1"), "2");
  assert.equal(evaluateCell({ A1: "x", A2: "4", B1: "=COUNTA(A1:A2)" }, "B1"), "2");
  assert.equal(evaluateCell({ A1: "2", B1: "3", C1: "4", D1: "=SUM(A1:C1)" }, "D1"), "9");
});
test("supports rounding and unary functions", () => {
  assert.equal(evaluateCell({ A1: "=ROUND(12.345,2)" }, "A1"), "12.35");
  assert.equal(evaluateCell({ A1: "=ABS(-8)" }, "A1"), "8");
  assert.equal(evaluateCell({ A1: "=SQRT(81)" }, "A1"), "9");
});
test("returns spreadsheet errors for invalid and unsafe calculations", () => {
  assert.equal(evaluateCell({ A1: "=1/0" }, "A1"), "#DIV/0!");
  assert.equal(evaluateCell({ A1: "=SQRT(-1)" }, "A1"), "#NUM!");
  assert.equal(evaluateCell({ A1: "=UNKNOWN(1)" }, "A1"), "#FORMULA!");
  assert.equal(evaluateCell({ A1: "=B1", B1: "=A1" }, "A1"), "#CIRCULAR!");
  assert.equal(evaluateCell({ A1: "10", B1: "=A1" }, "B1"), "10");
});
