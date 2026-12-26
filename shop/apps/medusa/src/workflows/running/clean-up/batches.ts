export const ROWS_AT_ONCE = 500;

interface Row {
    readonly id: string;
}

export interface NextRows {
    readonly id: { readonly $gt: string };
}

export async function forEachRow<Found extends Row>(
    readNext: (after: NextRows) => Promise<readonly Found[]>,
    work: (row: Found) => Promise<boolean>,
): Promise<number> {
    const faults: unknown[] = [];
    let removed = 0;
    let last = '';
    let found = ROWS_AT_ONCE;
    while (found === ROWS_AT_ONCE) {
        const rows = await readNext({ id: { $gt: last } });
        for (const row of rows) {
            try {
                removed += (await work(row)) ? 1 : 0;
            } catch (fault) {
                faults.push(fault);
            }
        }
        found = rows.length;
        last = rows.at(-1)?.id ?? last;
    }
    if (faults.length > 0) {
        throw new AggregateError(
            faults,
            `${faults.length} rows were not removed`,
        );
    }
    return removed;
}
