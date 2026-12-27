import { rowsOf } from '@minomarkt/medusa/tests/workflows/reports/read/blocks';
import {
    DAY,
    pretendShop,
    tablesOf,
} from '@minomarkt/medusa/tests/workflows/reports/read/pretend-shop';
import { AmountPart, AmountRowKind } from '@minomarkt/shared/values/order';
import { expect, it, vi } from 'vitest';

import {
    StandardPeriod,
    StandardQuestion,
} from '~/workflows/reports/read/standard/question';
import { vatReport } from '~/workflows/reports/read/standard/vat';

vi.mock('~/modules/system/settings/read', () => ({
    readSettings: vi.fn(),
}));

it('gives the deposit a row of its own, with rate 0', async () => {
    const shop = pretendShop(
        tablesOf([
            {
                dishes: [{ name: 'Limonade', pieces: 1 }],
                number: 1,
                rows: [
                    { cents: 1090, kind: AmountRowKind.Sale, vatCents: 90 },
                    {
                        cents: 15,
                        kind: AmountRowKind.Sale,
                        part: AmountPart.Deposit,
                        vatRate: 0,
                    },
                ],
            },
        ]),
    );
    const blocks = await vatReport(
        shop,
        StandardQuestion.parse({ period: StandardPeriod.Today }),
        { from: DAY, to: DAY },
    );
    expect(rowsOf({ blocks }, 'Btw per tarief')).toEqual([
        ['Gerechten', 9, 1000, 90, 1],
        ['Statiegeld', 0, 15, 0, 1],
        ['Totaal', null, 1015, 90, 1],
    ]);
});
