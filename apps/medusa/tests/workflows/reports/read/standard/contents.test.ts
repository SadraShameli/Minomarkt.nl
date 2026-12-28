import { NAMES_WHAT_COUNTS } from '@minomarkt/medusa/tests/workflows/reports/read/blocks';
import {
    DAY,
    pretendShop,
} from '@minomarkt/medusa/tests/workflows/reports/read/pretend-shop';
import { describe, expect, it, vi } from 'vitest';

import {
    StandardQuestion,
    StandardReport,
} from '~/workflows/reports/read/standard/question';
import { readStandardReport } from '~/workflows/reports/read/standard/read';

vi.mock('~/modules/system/settings/read', () => ({
    readSettings: vi.fn(),
}));

const WITH_AMOUNTS = Object.values(StandardReport).filter(
    (name) => name !== StandardReport.Stock,
);

describe('a standard report with amounts', () => {
    it.each(WITH_AMOUNTS)('%s says what is counted', async (name) => {
        const report = await readStandardReport(
            pretendShop({}),
            name,
            StandardQuestion.parse({ period: { from: DAY, to: DAY } }),
            new Date('2027-01-09T13:30:00.000Z'),
        );
        expect(report.dateName).not.toBe('');
        for (const named of NAMES_WHAT_COUNTS) {
            expect(report.contents).toMatch(named);
        }
    });
});
