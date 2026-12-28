import { Cents } from '@minomarkt/shared/shapes/basics';
import { Receipt } from '@minomarkt/shared/shapes/receipt';
import * as z from 'zod';

import { LinkAddress } from './addresses.ts';
import { OrderValues } from './values.ts';

export const ReceiptValues = OrderValues.extend({
    receipt: Receipt.pick({
        kind: true,
        number: true,
        madeOn: true,
        rates: true,
        seller: true,
        total: true,
    }),
    receiptAddress: LinkAddress,
    changed: z.boolean().default(false),
    refundedEarlierCents: Cents.default(0),
});

export type ReceiptValues = z.infer<typeof ReceiptValues>;
