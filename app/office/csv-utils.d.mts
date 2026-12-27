export function parseCsv(input: string): string[][];
export function stringifyCsv(rows: unknown[][]): string;
export type CsvImportColumn = { name: string; type: "text" | "number" | "date" | "boolean" };
export type CsvImportRecord = { user_id: string; table_id: string; row_data: Record<string, string | number | boolean | null> };
export function buildCsvImportRecords(parsed: string[][], columns: CsvImportColumn[], userId: string, tableId: string, maxRows?: number): CsvImportRecord[];
