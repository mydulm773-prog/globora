export type FormulaGrid = Record<string, string>;

export function evaluateCell(grid: Record<string, string>, address: string, depth = 0): string => {
    const raw = grid[address] ?? "";
    if (!raw.startsWith("=")) return raw;
    if (depth > 12) return "#CIRCULAR!";

    const expression = raw.slice(1).trim().toUpperCase();
    const cellValue = (token: string): number => {
      const value = /^[A-H]\\d+$/.test(token) ? evaluateCell(token, depth + 1) : token;
      if (value === "") return 0;
      const number = Number(value);
      return Number.isFinite(number) ? number : Number.NaN;
    };
    const range = expression.match(/^(SUM|AVERAGE|COUNT|COUNTA|MIN|MAX|PRODUCT)\\(([A-H]\\d+):([A-H]\\d+)\\)$/);
    if (range) {
      const [, fn, first, last] = range;
      const startRow = Math.min(Number(first.slice(1)), Number(last.slice(1)));
      const endRow = Math.max(Number(first.slice(1)), Number(last.slice(1)));
      const startColumn = Math.min(first.charCodeAt(0), last.charCodeAt(0));
      const endColumn = Math.max(first.charCodeAt(0), last.charCodeAt(0));
      const cells: string[] = [];
      for (let row = startRow; row <= endRow; row++) {
        for (let column = startColumn; column <= endColumn; column++) {
          const key = String.fromCharCode(column) + row;
          cells.push(grid[key] ?? "");
        }
      }
      if (fn === "COUNTA") return String(cells.filter(value => value.trim() !== "").length);
      const numbers = cells.flatMap((value, index) => {
        if (value.trim() === "") return [];
        const row = startRow + Math.floor(index / (endColumn - startColumn + 1));
        const column = startColumn + index % (endColumn - startColumn + 1);
        return [cellValue(String.fromCharCode(column) + row)];
      });
      if (numbers.some(number => !Number.isFinite(number))) return "#VALUE!";
      if (fn === "COUNT") return String(numbers.length);
      if (!numbers.length) return "0";
      if (fn === "SUM") return String(numbers.reduce((a, b) => a + b, 0));
      if (fn === "AVERAGE") return String(numbers.reduce((a, b) => a + b, 0) / numbers.length);
      if (fn === "MIN") return String(Math.min(...numbers));
      if (fn === "MAX") return String(Math.max(...numbers));
      return String(numbers.reduce((a, b) => a * b, 1));
    }

    const round = expression.match(/^ROUND\\(([^,]+),\\s*(-?\\d+)\\)$/);
    if (round) {
      const number = cellValue(round[1].trim());
      const digits = Math.max(-10, Math.min(10, Number(round[2])));
      if (!Number.isFinite(number)) return "#VALUE!";
      const factor = 10 ** digits;
      return String(Math.round((number + Number.EPSILON) * factor) / factor);
    }
    const unary = expression.match(/^(ABS|SQRT)\\(([^)]+)\\)$/);
    if (unary) {
      const number = cellValue(unary[2].trim());
      if (!Number.isFinite(number)) return "#VALUE!";
      if (unary[1] === "SQRT" && number < 0) return "#NUM!";
      return String(unary[1] === "ABS" ? Math.abs(number) : Math.sqrt(number));
    }

    const arithmetic = expression.match(/^([A-H]\\d+|-?\\d+(?:\\.\\d+)?|\\.[0-9]+)\\s*([+*\\-/^])\\s*([A-H]\\d+|-?\\d+(?:\\.\\d+)?|\\.[0-9]+)$/);
    if (arithmetic) {
      const a = cellValue(arithmetic[1]), b = cellValue(arithmetic[3]);
      if (!Number.isFinite(a) || !Number.isFinite(b)) return "#VALUE!";
      if (arithmetic[2] === "+") return String(a + b);
      if (arithmetic[2] === "-") return String(a - b);
      if (arithmetic[2] === "*") return String(a * b);
      if (arithmetic[2] === "^") return String(a ** b);
      return b === 0 ? "#DIV/0!" : String(a / b);
    }
    return "#FORMULA!";
};
