import Papa from 'papaparse';

export const BYTE_ORDER_MARK = '\uFEFF';
export const LINE_END = '\n';

const FORMULA_START = /^\s*(?:[=@]|[+-](?!\d+(?:\.\d+)?$))/;

export function csvOf(
    rows: readonly Readonly<Record<string, unknown>>[],
    delimiter: ',' | ';',
): string {
    return rows.length === 0
        ? ''
        : Papa.unparse([...rows], {
              columns: [...new Set(rows.flatMap((row) => Object.keys(row)))],
              delimiter,
              escapeFormulae: FORMULA_START,
              newline: LINE_END,
          });
}
