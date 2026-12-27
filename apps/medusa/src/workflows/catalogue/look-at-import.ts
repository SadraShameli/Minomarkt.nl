import type { MedusaContainer } from '@medusajs/framework/types';
import { ProductStatus } from '@medusajs/framework/utils';
import { DetailFault, ProblemCode } from '@minomarkt/shared/problems';
import { TermKind } from '@minomarkt/shared/values/catalogue';
import Papa from 'papaparse';
import { z } from 'zod';

import { mapInGroups } from '~/lib/do-each';
import { readProblem, throwProblem } from '~/lib/problem';

import { readPhotoOfNow } from '../content/ask-photos.ts';
import {
    cleanCell,
    DISH_COLUMNS,
    type DishSheet,
    ID_TITLE,
    ImportFault,
    type NameBooks,
    PHOTOS_FIELD,
    SEEN_STOCK_TITLE,
    STOCK_FIELD,
    TERMS_FIELD,
    titleOfField,
} from './dish-columns.ts';
import { readSheets } from './export-dishes.ts';
import { requireFreeHandle } from './product-fields.ts';
import { readLastVersionId } from './read-version.ts';
import { linesBeforeSaving, requireLinks, withChange } from './save-dish.ts';
import {
    ChosenPhoto,
    DishChange,
    DishChoicesInput,
    NewDish,
} from './schemas.ts';
import { DishStockBody } from './set-dish-stock.ts';
import { stateOf } from './state-of.ts';
import { checkPreorder, planDish, requireFreeNumber } from './write-dish.ts';

const LARGEST_FILE = 2 * 1024 * 1024;
const MOST_ROWS = 1000;
const ROWS_AT_ONCE = 10;
const ROWS_BEFORE_FIRST = 2;

function stockMovedOn(inFile: string, now: string): string {
    const nameOf = (stock: string): string => stock || 'onbeperkt';
    return `De voorraad was ${nameOf(inFile)} toen dit bestand werd gemaakt en is nu ${nameOf(now)}. Kijk of het nieuwe aantal nog klopt.`;
}

const STARTS_AS_DRAFT =
    'Een nieuw gerecht begint als concept. Zet het zelf online als het klaar is.';

export const ImportFile = z.strictObject({ file: z.string().min(1) });
export type ImportFile = z.infer<typeof ImportFile>;

export const ImportResult = {
    Changed: 'changed',
    New: 'new',
    Unchanged: 'unchanged',
    Wrong: 'wrong',
} as const;

export type ImportResult = (typeof ImportResult)[keyof typeof ImportResult];

export interface CellChange {
    readonly column: string;
    readonly from: string;
    readonly to: string;
}

export interface CellFault {
    readonly column: string | null;
    readonly fault: ImportFault;
    readonly value: string | null;
}

export interface LookedRow {
    readonly changes: readonly CellChange[];
    readonly dishId: string | null;
    readonly faults: readonly CellFault[];
    readonly name: string;
    readonly notes: readonly string[];
    readonly number: number;
    readonly result: ImportResult;
}

export interface ImportLook {
    readonly key: string | null;
    readonly rows: readonly LookedRow[];
}

export interface ImportRow {
    readonly change: DishChange;
    readonly groupIds: string[] | null;
    readonly number: number;
    readonly productId: string | null;
    readonly stock: {
        readonly number: number | null;
        readonly seen: number | null;
    } | null;
    readonly version: string | null;
}

export interface ImportPlan {
    readonly look: ImportLook;
    readonly rows: readonly ImportRow[];
}

interface FileRow {
    readonly cells: Readonly<Record<string, string | undefined>>;
    readonly number: number;
}

interface MatchedRow extends FileRow {
    readonly sheet: DishSheet | null;
}

interface ReadRow {
    readonly changes: readonly CellChange[];
    readonly faults: readonly CellFault[];
    readonly values: ReadonlyMap<string, unknown>;
}

interface PlannedRow {
    readonly looked: LookedRow;
    readonly row: ImportRow | null;
}

const OWN_PARTS = {
    choice_groups: DishChoicesInput.shape.group_ids.optional(),
    stock: DishStockBody.shape.number,
};

const ChangedRow = DishChange.extend(OWN_PARTS);

const NewRow = NewDish.extend(OWN_PARTS);

function refuseFile(field: string, fault: DetailFault, maximum = 0): never {
    return throwProblem(ProblemCode.DetailsMissing, {
        fields: [
            fault === DetailFault.TooLong
                ? { fault, field, maximum }
                : { fault, field },
        ],
    });
}

export function readRows(file: string): FileRow[] {
    if (Buffer.byteLength(file) > LARGEST_FILE) {
        refuseFile('file', DetailFault.TooLong, LARGEST_FILE);
    }
    const text = file.replaceAll(/\r\n?/g, '\n');
    const [firstLine = ''] = text.split('\n', 1);
    const { data, errors } = Papa.parse<string[]>(text, {
        delimiter: firstLine.includes(';') ? ';' : ',',
        newline: '\n',
    });
    if (errors.length > 0) {
        refuseFile('file', DetailFault.Invalid);
    }
    const [header = [], ...lines] = data;
    const titles = header.map((title) => title.trim());
    const rows = lines.map((line): FileRow['cells'] =>
        Object.fromEntries(
            titles
                .map((title, place) => [title, line[place]] as const)
                .filter(([title]) => title !== ''),
        ),
    );
    const known = new Set([
        ID_TITLE,
        SEEN_STOCK_TITLE,
        ...DISH_COLUMNS.map(({ title }) => title),
    ]);
    const unknown = Object.keys(rows[0] ?? {}).filter(
        (title) => !known.has(title),
    );
    if (unknown.length > 0) {
        throwProblem(ProblemCode.DetailsMissing, {
            fields: unknown.map((field) => ({
                fault: DetailFault.Invalid,
                field,
            })),
        });
    }
    const filled = rows
        .map((cells, place) => ({ cells, number: place + ROWS_BEFORE_FIRST }))
        .filter(({ cells }) =>
            Object.values(cells).some((cell) => (cell ?? '').trim() !== ''),
        );
    if (filled.length === 0) {
        refuseFile('file', DetailFault.Required);
    }
    if (filled.length > MOST_ROWS) {
        refuseFile('rows', DetailFault.TooLong, MOST_ROWS);
    }
    return filled;
}

function cellIn({ cells }: FileRow, title: string | null): string {
    return cleanCell(cells[title ?? ''] ?? '');
}

function seenStockIn(cells: FileRow['cells']): string | null {
    const seen = cells[SEEN_STOCK_TITLE];
    return seen === undefined ? null : cleanCell(seen);
}

function stockNotes({ cells }: FileRow, { changes }: ReadRow): string[] {
    const seen = seenStockIn(cells);
    const stock = changes.find(
        ({ column }) => column === titleOfField(STOCK_FIELD),
    );
    return seen === null || stock === undefined || stock.from === seen
        ? []
        : [stockMovedOn(seen, stock.from)];
}

export function matchRows(
    rows: readonly FileRow[],
    sheets: readonly DishSheet[],
): MatchedRow[] {
    const byId = new Map(sheets.map((sheet) => [sheet.id, sheet]));
    const byNumber = new Map(
        sheets.flatMap((sheet) =>
            sheet.dish.product_number === null
                ? []
                : [[sheet.dish.product_number, sheet] as const],
        ),
    );
    const byAddress = new Map(
        sheets.map((sheet) => [sheet.dish.handle, sheet]),
    );
    return rows.map((row) => ({
        ...row,
        sheet:
            byId.get(cellIn(row, ID_TITLE)) ??
            byNumber.get(cellIn(row, titleOfField('product_number'))) ??
            byAddress.get(cellIn(row, titleOfField('handle'))) ??
            null,
    }));
}

export function readRow(
    { cells, sheet }: MatchedRow,
    books: NameBooks,
): ReadRow {
    const changes: CellChange[] = [];
    const faults: CellFault[] = [];
    const values = new Map<string, unknown>();
    for (const { cellOf, field, read, title } of DISH_COLUMNS) {
        if (!(title in cells)) {
            continue;
        }
        const cell = cells[title];
        const from = sheet === null ? '' : cellOf(sheet, books);
        if (cell === undefined && from === '') {
            continue;
        }
        if (cell === undefined) {
            faults.push({
                column: title,
                fault: ImportFault.MissingCells,
                value: null,
            });
            continue;
        }
        if (
            cleanCell(cell) === from ||
            (field === STOCK_FIELD && cleanCell(cell) === seenStockIn(cells))
        ) {
            continue;
        }
        const wanted = read(cell, books);
        if ('fault' in wanted) {
            faults.push({ column: title, ...wanted });
        } else if (wanted.cell !== from) {
            changes.push({ column: title, from, to: wanted.cell });
            values.set(field, wanted.found);
        }
    }
    return { changes, faults, values };
}

function termIds(
    values: ReadonlyMap<string, unknown>,
    sheet: DishSheet | null,
    books: NameBooks,
): unknown[] {
    const now = sheet?.dish.term_ids ?? [];
    const kinds = Object.values(TermKind);
    return [
        ...now.filter((id) => kinds.every((kind) => !books[kind].ids.has(id))),
        ...kinds.flatMap((kind): unknown[] => {
            const wanted = values.get(`${TERMS_FIELD}${kind}`);
            return Array.isArray(wanted)
                ? wanted
                : now.filter((id) => books[kind].ids.has(id));
        }),
    ];
}

function toInput(
    values: ReadonlyMap<string, unknown>,
    sheet: DishSheet | null,
    books: NameBooks,
): Record<string, unknown> {
    const input: Record<string, unknown> = {};
    const details: Record<string, unknown> = {};
    for (const [field, value] of values) {
        if (field.startsWith(TERMS_FIELD)) {
            input.term_ids = termIds(values, sheet, books);
        } else if (field.startsWith('details.')) {
            details[field.slice('details.'.length)] = value;
        } else {
            input[field] = value;
        }
    }
    return Object.keys(details).length === 0 ? input : { ...input, details };
}

async function findPhotos(
    numbers: readonly string[],
    sheet: DishSheet | null,
): Promise<{ faults: CellFault[]; photos: ChosenPhoto[] }> {
    const shown = z
        .array(ChosenPhoto.nullable().catch(null))
        .parse(sheet?.dish.photos ?? []);
    const found = await Promise.all(
        numbers.map(async (number) => {
            const known = shown.find((photo) => photo?.photo_id === number);
            if (known) {
                return { number, photo: known };
            }
            const now = await readPhotoOfNow(number);
            if (now === null) {
                return { number, photo: null };
            }
            const { id, ...photo } = now;
            return { number, photo: { ...photo, photo_id: id } };
        }),
    );
    return {
        faults: found.flatMap(({ number, photo }) =>
            photo === null
                ? [
                      {
                          column: titleOfField(PHOTOS_FIELD),
                          fault: ImportFault.UnknownName,
                          value: number,
                      },
                  ]
                : [],
        ),
        photos: found.flatMap(({ photo }) => photo ?? []),
    };
}

function faultOfIssue({ code, path }: z.core.$ZodIssue): CellFault {
    return {
        column: titleOfField(path.join('.')),
        fault: code === 'too_big' ? ImportFault.TooLong : ImportFault.Invalid,
        value: null,
    };
}

async function faultsOf(check: () => Promise<unknown>): Promise<CellFault[]> {
    try {
        await check();
        return [];
    } catch (error) {
        const problem = readProblem(error);
        if (problem?.code !== ProblemCode.DetailsMissing) {
            throw error;
        }
        return problem.values.fields.map(({ fault, field }) => ({
            column: titleOfField(field),
            fault,
            value: null,
        }));
    }
}

async function checkNewDish(
    scope: MedusaContainer,
    change: DishChange,
): Promise<void> {
    const { allow_backorder = false, details, handle, product_number } = change;
    if (handle !== undefined) {
        await requireFreeHandle(scope, '', handle);
    }
    if (product_number) {
        await requireFreeNumber(scope, '', product_number);
    }
    checkPreorder(
        {
            order_until: details?.order_until ?? null,
            preorder_day: details?.preorder_day ?? null,
        },
        allow_backorder,
    );
}

async function checkRow(
    scope: MedusaContainer,
    sheet: DishSheet | null,
    change: DishChange,
): Promise<void> {
    await requireLinks(scope, sheet?.id ?? '', change);
    if (sheet === null) {
        await checkNewDish(scope, change);
        return;
    }
    const { details, ...content } = sheet.dish;
    if (details !== null) {
        const dish = { ...content, details };
        await planDish(scope, sheet.id, dish, withChange(dish, change, null));
    }
}

function isNewOnline(
    sheet: DishSheet | null,
    values: ReadonlyMap<string, unknown>,
): boolean {
    return sheet === null && values.get('status') === ProductStatus.PUBLISHED;
}

async function planRow(
    scope: MedusaContainer,
    matched: MatchedRow,
    books: NameBooks,
): Promise<PlannedRow> {
    const { number, sheet } = matched;
    const read = readRow(matched, books);
    const looked = {
        changes: read.changes,
        dishId: sheet?.id ?? null,
        faults: read.faults,
        name:
            cellIn(matched, titleOfField('title')) || (sheet?.dish.title ?? ''),
        notes: [],
        number,
    };
    const wrong = (faults: readonly CellFault[]): PlannedRow => ({
        looked: { ...looked, faults, result: ImportResult.Wrong },
        row: null,
    });
    if (read.faults.length > 0) {
        return wrong(read.faults);
    }
    if (sheet !== null && read.values.size === 0) {
        return {
            looked: { ...looked, result: ImportResult.Unchanged },
            row: null,
        };
    }
    const values = new Map(read.values);
    const numbers = z
        .array(z.string())
        .optional()
        .parse(values.get(PHOTOS_FIELD));
    if (numbers !== undefined) {
        const { faults, photos } = await findPhotos(numbers, sheet);
        if (faults.length > 0) {
            return wrong(faults);
        }
        values.set(PHOTOS_FIELD, photos);
    }
    if (sheet === null) {
        values.delete('status');
    }
    const input = toInput(values, sheet, books);
    const parsed = (sheet === null ? NewRow : ChangedRow).safeParse(input);
    if (!parsed.success) {
        return wrong(parsed.error.issues.map(faultOfIssue));
    }
    const { choice_groups, stock, ...change } = parsed.data;
    const faults = await faultsOf(() => checkRow(scope, sheet, change));
    if (faults.length > 0) {
        return wrong(faults);
    }
    const version =
        sheet === null ? null : await readLastVersionId(scope, sheet.id);
    return {
        looked: {
            ...looked,
            notes: [
                ...(isNewOnline(sheet, read.values) ? [STARTS_AS_DRAFT] : []),
                ...(sheet === null ? [] : stockNotes(matched, read)),
                ...(sheet === null
                    ? []
                    : await linesBeforeSaving(scope, {
                          change,
                          productId: sheet.id,
                          version,
                      })),
            ],
            result: sheet === null ? ImportResult.New : ImportResult.Changed,
        },
        row: {
            change,
            groupIds: choice_groups ?? null,
            number,
            productId: sheet?.id ?? null,
            stock:
                stock === undefined
                    ? null
                    : { number: stock, seen: sheet?.stock ?? null },
            version,
        },
    };
}

export function findDoubles(
    rows: readonly MatchedRow[],
): ReadonlyMap<number, CellFault> {
    const faults = new Map<number, CellFault>();
    const look = (
        title: string | null,
        valueOf: (row: MatchedRow) => string | null,
    ): void => {
        const first = new Map<string, number>();
        for (const row of rows) {
            const value = valueOf(row);
            if (!value) {
                continue;
            }
            const other = first.get(value);
            if (other === undefined) {
                first.set(value, row.number);
                continue;
            }
            const fault = {
                column: title,
                fault: ImportFault.TwiceInFile,
                value,
            };
            faults.set(other, fault);
            faults.set(row.number, fault);
        }
    };
    const handle = titleOfField('handle');
    const productNumber = titleOfField('product_number');
    look(handle, (row) => cellIn(row, handle));
    look(productNumber, (row) => cellIn(row, productNumber));
    look(ID_TITLE, ({ sheet }) => sheet?.id ?? null);
    return faults;
}

export async function planImport(
    scope: MedusaContainer,
    { file }: ImportFile,
): Promise<ImportPlan> {
    const rows = readRows(file);
    const { books, sheets } = await readSheets(scope);
    const matched = matchRows(rows, sheets);
    const doubles = findDoubles(matched);
    const planned = await mapInGroups(
        matched,
        ROWS_AT_ONCE,
        async (row): Promise<PlannedRow> => {
            const one = await planRow(scope, row, books);
            const double = doubles.get(row.number);
            return double === undefined
                ? one
                : {
                      looked: {
                          ...one.looked,
                          faults: [...one.looked.faults, double],
                          result: ImportResult.Wrong,
                      },
                      row: null,
                  };
        },
    );
    const looked = planned.map((one) => one.looked);
    const work = planned.flatMap(({ row }) => row ?? []);
    const isReady =
        work.length > 0 &&
        looked.every(({ result }) => result !== ImportResult.Wrong);
    return {
        look: {
            key: isReady ? stateOf({ looked, work }) : null,
            rows: looked,
        },
        rows: isReady ? work : [],
    };
}

export async function lookAtImport(
    scope: MedusaContainer,
    file: ImportFile,
): Promise<ImportLook> {
    return (await planImport(scope, file)).look;
}
