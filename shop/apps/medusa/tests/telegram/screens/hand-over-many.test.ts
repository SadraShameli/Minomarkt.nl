import type { MedusaContainer } from '@medusajs/framework/types';
import { ProblemCode } from '@minomarkt/shared/problems';
import { OrderState } from '@minomarkt/shared/values/order';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { ShopContext } from '../../../src/telegram/context.ts';
import { toText } from '../../../src/telegram/screen-text.ts';
import {
    handedOverScreen,
    handOverScreen,
    readTicked,
} from '../../../src/telegram/screens/hand-over-many.ts';
import { inventShort } from '../invent-short.ts';

const { stored } = vi.hoisted(() => ({ stored: new Map<string, string>() }));

vi.mock('../../../src/telegram/session-store.ts', () => ({
    readArgument: async (_scope: unknown, subject: string) =>
        stored.get(subject) ?? null,
    saveArgument: async (_scope: unknown, value: string) => {
        const subject = `~code${stored.size}`;
        stored.set(subject, value);
        return subject;
    },
}));

const context = {
    shop: { scope: {} as MedusaContainer },
} as unknown as ShopContext;
const ready = [1042, 1043].map((number) =>
    inventShort(number, undefined, { state: OrderState.Ready }),
);

beforeEach(() => {
    stored.clear();
});

describe('ticking orders', () => {
    it('adds, takes off, and a double tap changes nothing more', async () => {
        const one = await readTicked(context, '.1042');
        expect(one.numbers).toEqual(['1042']);
        const two = await readTicked(context, `${one.subject}.1043`);
        const again = await readTicked(context, `${one.subject}.1043`);
        expect(two.numbers).toEqual(['1042', '1043']);
        expect(again.numbers).toEqual(two.numbers);
        const off = await readTicked(context, `${one.subject}.1042`);
        expect(off).toEqual({ numbers: [], subject: '' });
    });

    it('shows the ticks and how many are chosen', async () => {
        const ticked = await readTicked(context, '.1042');
        const screen = handOverScreen(ready, ticked, 1);
        const text = toText(screen);
        expect(text).toContain('[✅ 1042]');
        expect(text).toContain('[⬜ 1043]');
        expect(text).toContain('[Controleer selectie (1)]');
        expect(screen.items?.[1]).toMatchObject({
            data: `2:s:pu:${ticked.subject}.1043:`,
        });
    });

    it('names what the customer still pays', () => {
        const none = { numbers: [], subject: '' };
        const text = (toCollectCents: number) =>
            toText(
                handOverScreen(
                    [inventShort(1042, undefined, { toCollectCents })],
                    none,
                    1,
                ),
            );
        expect(text(1370)).toMatch(/nog te ontvangen €\s13,70/);
        expect(text(0)).not.toContain('nog te ontvangen');
    });

    it('does not count an order that is gone from the list', () => {
        const screen = handOverScreen(
            ready,
            { numbers: ['999'], subject: '~code' },
            1,
        );
        expect(toText(screen)).not.toContain('Controleer selectie');
    });

    it('says when nothing is ready', () => {
        const empty = { numbers: [], subject: '' };
        expect(toText(handOverScreen([], empty, 1))).toContain(
            'Geen bestellingen klaar om af te halen.',
        );
    });
});

describe('the answer', () => {
    it('names each skipped order with the reason', () => {
        const text = toText(
            handedOverScreen({
                done: ['order_1042'],
                skipped: [
                    {
                        number: '1043',
                        orderId: 'order_1043',
                        problem: {
                            code: ProblemCode.AlreadyDone,
                            values: {
                                at: '2027-01-09T16:42:00.000Z',
                                person: 'Sam',
                                state: 'picked_up',
                            },
                        },
                    },
                ],
            }),
        );
        expect(text).toContain('1 bestelling als opgehaald gemarkeerd');
        expect(text).toMatch(/#1043: Dit was al gedaan\..*Sam.*17:42/);
    });
});
