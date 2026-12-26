import { describe, expect, it, vi } from 'vitest';

import {
    forEachRow,
    type NextRows,
    ROWS_AT_ONCE,
} from '../../../../src/workflows/running/clean-up/batches.ts';

const rows = Array.from({ length: ROWS_AT_ONCE + 1 }, (_, index) => ({
    id: String(index).padStart(4, '0'),
}));

async function readNext({ id }: NextRows) {
    return rows.filter((row) => row.id > id.$gt).slice(0, ROWS_AT_ONCE);
}

describe('rows in small groups', () => {
    it('passes rows that must wait and reaches the ones behind them', async () => {
        const last = rows.at(-1)?.id;
        expect(await forEachRow(readNext, async ({ id }) => id === last)).toBe(
            1,
        );
    });

    it('goes on after a row that failed, and fails loud at the end', async () => {
        const work = vi
            .fn<() => Promise<boolean>>()
            .mockRejectedValueOnce(new Error('invented fault'))
            .mockResolvedValue(true);
        await expect(forEachRow(readNext, work)).rejects.toThrow(
            '1 rows were not removed',
        );
        expect(work).toHaveBeenCalledTimes(rows.length);
    });
});
