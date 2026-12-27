const CELL = /^([A-Z]{1,3})([1-9][0-9]*)$/;
const RANGE = /^([A-Z]{1,3}[1-9][0-9]*):([A-Z]{1,3}[1-9][0-9]*)$/;

function columnNumber(letters) {
  return [...letters].reduce((value, letter) => value * 26 + letter.charCodeAt(0) - 64, 0);
}
function columnLabel(number) {
  let label = "";
  while (number > 0) {
    const remainder = (number - 1) % 26;
    label = String.fromCharCode(65 + remainder) + label;
    number = Math.floor((number - 1) / 26);
  }
  return label;
}
function parseAddress(address) {
  const match = CELL.exec(address);
  if (!match) return null;
  return { column: columnNumber(match[1]), row: Number(match[2]) };
}
function expandRange(grid, range) {
  const match = RANGE.exec(range);
  if (!match) return null;
  const first = parseAddress(match[1]);
  const last = parseAddress(match[2]);
  if (!first || !last) return null;
  const cells = [];
  const minRow = Math.min(first.row, last.row);
  const maxRow = Math.max(first.row, last.row);
  const minColumn = Math.min(first.column, last.column);
  const maxColumn = Math.max(first.column, last.column);
  if ((maxRow - minRow + 1) * (maxColumn - minColumn + 1) > 10000) return null;
  for (let row = minRow; row <= maxRow; row++) {
    for (let column = minColumn; column <= maxColumn; column++) {
      const address = columnLabel(column) + row;
      cells.push({ address, value: grid[address] ?? "" });
    }
  }
  return cells;
}
function formatNumber(value) {
  if (!Number.isFinite(value)) return "#NUM!";
  return String(Number(value.toPrecision(12)));
}
function evaluateCell(grid, address, stack = new Set()) {
  const raw = String(grid[address] ?? "");
  if (!raw.startsWith("=")) return raw;
  if (stack.has(address)) return "#CIRCULAR!";
  const nextStack = new Set(stack);
  nextStack.add(address);
  const expression = raw.slice(1).trim().toUpperCase();
  const resolve = token => {
    const ref = parseAddress(token);
    if (ref) {
      const value = evaluateCell(grid, token, nextStack);
      if (value === "#CIRCULAR!") return value;
      if (value === "") return 0;
      const number = Number(value);
      return Number.isFinite(number) ? number : NaN;
    }
    const number = Number(token);
    return Number.isFinite(number) ? number : NaN;
  };

  const rangeCall = /^(SUM|AVERAGE|COUNT|COUNTA|MIN|MAX|PRODUCT)\(([^()]+)\)$/.exec(expression);
  if (rangeCall) {
    const [, fn, rangeText] = rangeCall;
    const cells = expandRange(grid, rangeText.trim());
    if (!cells) return "#REF!";
    if (fn === "COUNTA") return String(cells.filter(cell => String(cell.value).trim() !== "").length);
    const values = [];
    for (const cell of cells) {
      if (String(cell.value).trim() === "") continue;
      const value = evaluateCell(grid, cell.address, nextStack);
      if (value === "#CIRCULAR!") return value;
      const number = Number(value);
      if (!Number.isFinite(number)) return "#VALUE!";
      values.push(number);
    }
    if (fn === "COUNT") return String(values.length);
    if (!values.length) return "0";
    if (fn === "SUM") return formatNumber(values.reduce((a, b) => a + b, 0));
    if (fn === "AVERAGE") return formatNumber(values.reduce((a, b) => a + b, 0) / values.length);
    if (fn === "MIN") return formatNumber(Math.min(...values));
    if (fn === "MAX") return formatNumber(Math.max(...values));
    return formatNumber(values.reduce((a, b) => a * b, 1));
  }

  const round = /^ROUND\(([^,()]+),\s*(-?\d+)\)$/.exec(expression);
  if (round) {
    const value = resolve(round[1].trim());
    const digits = Math.max(-10, Math.min(10, Number(round[2])));
    if (!Number.isFinite(value)) return "#VALUE!";
    const factor = 10 ** digits;
    return formatNumber(Math.round((value + Number.EPSILON) * factor) / factor);
  }
  const unary = /^(ABS|SQRT)\(([^()]+)\)$/.exec(expression);
  if (unary) {
    const value = resolve(unary[2].trim());
    if (!Number.isFinite(value)) return "#VALUE!";
    if (unary[1] === "SQRT" && value < 0) return "#NUM!";
    return formatNumber(unary[1] === "ABS" ? Math.abs(value) : Math.sqrt(value));
  }

  const directRef = parseAddress(expression);
  if (directRef) {
    const value = evaluateCell(grid, expression, nextStack);
    return value === "#CIRCULAR!" ? value : value;
  }
  const arithmetic = /^([A-Z]{1,3}[1-9][0-9]*|-?(?:\d+(?:\.\d+)?|\.\d+))\s*([+*\-/^])\s*([A-Z]{1,3}[1-9][0-9]*|-?(?:\d+(?:\.\d+)?|\.\d+))$/.exec(expression);
  if (arithmetic) {
    const left = resolve(arithmetic[1]);
    const right = resolve(arithmetic[3]);
    if (!Number.isFinite(left) || !Number.isFinite(right)) return "#VALUE!";
    switch (arithmetic[2]) {
      case "+": return formatNumber(left + right);
      case "-": return formatNumber(left - right);
      case "*": return formatNumber(left * right);
      case "/": return right === 0 ? "#DIV/0!" : formatNumber(left / right);
      case "^": return formatNumber(left ** right);
      default: return "#FORMULA!";
    }
  }
  return "#FORMULA!";
}

module.exports = { evaluateCell };
