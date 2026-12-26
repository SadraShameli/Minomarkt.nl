import type * as z from 'zod';

import { Receipt } from '@minomarkt/shared/shapes/receipt';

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
});

export type ReceiptValues = z.infer<typeof ReceiptValues>;
