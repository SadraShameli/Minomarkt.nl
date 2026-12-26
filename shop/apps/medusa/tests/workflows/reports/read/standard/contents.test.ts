import { describe, expect, it, vi } from 'vitest';

import {
    StandardQuestion,
    StandardReport,
} from '../../../../../src/workflows/reports/read/standard/question.ts';
import { readStandardReport } from '../../../../../src/workflows/reports/read/standard/read.ts';
import { NAMES_WHAT_COUNTS } from '../blocks.ts';
import { DAY, pretendShop } from '../pretend-shop.ts';

vi.mock('../../../../../src/modules/system/settings/read.ts', () => ({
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
