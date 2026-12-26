import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { ShopContext } from '../../../src/telegram/context.ts';
import { oldButtonScreen } from '../../../src/telegram/screens/old-button.ts';
import { toText } from '../../../src/telegram/screen-text.ts';

const listOrders = vi.fn(async (): Promise<{ id: string }[]> => []);
const listOrderRecords = vi.fn(
    async (): Promise<{ visible_number: number }[]> => [],
);
const scope = {
    resolve: (name: string) =>
        name === Modules.ORDER ? { listOrders } : { listOrderRecords },
} as unknown as MedusaContainer;
const context = { shop: { scope } } as ShopContext;

beforeEach(() => {
    vi.clearAllMocks();
});

describe('a button of the old shop', () => {
    it('opens the order that was moved, by its old id first', async () => {
        listOrders.mockResolvedValueOnce([{ id: 'order_1' }]);
        listOrderRecords.mockResolvedValueOnce([{ visible_number: 1042 }]);
        const text = toText(await oldButtonScreen(context, { number: '77' }));
        expect(listOrders).toHaveBeenCalledWith(
            { metadata: { old_id: '77' } },
            expect.anything(),
        );
        expect(listOrderRecords).toHaveBeenCalledWith(
            { order_id: 'order_1' },
            expect.anything(),
        );
        expect(text).toContain('Er is niets veranderd.');
        expect(text).toContain('[Open bestelling #1042]');
    });

    it('then looks for the visible number', async () => {
        listOrderRecords.mockResolvedValueOnce([{ visible_number: 77 }]);
        const text = toText(await oldButtonScreen(context, { number: '77' }));
        expect(listOrderRecords).toHaveBeenCalledWith(
            { visible_number: 77 },
            expect.anything(),
        );
        expect(text).toContain('[Open bestelling #77]');
    });

    it('offers only the menu without an order', async () => {
        const screen = await oldButtonScreen(context, { number: null });
        expect(listOrders).not.toHaveBeenCalled();
        expect(toText(screen)).toContain('[Hoofdmenu]');
        expect(toText(screen)).not.toContain('Open bestelling');
    });
});
