import type { MedusaContainer } from '@medusajs/framework/types';
import { inventShort } from '@minomarkt/medusa/tests/telegram/invent-short';
import { momentOf } from '@minomarkt/shared/dates';
import { ProblemCode } from '@minomarkt/shared/problems';
import { OrderState, PickupTimeState } from '@minomarkt/shared/values/order';
import { Channel, Role } from '@minomarkt/shared/values/people';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { throwProblem } from '~/lib/problem';
import verzet from '~/telegram/commands/verzet';
import type { ShopContext } from '~/telegram/context';
import { toText } from '~/telegram/screen-text';
import freeTimes, { freeTimesScreen } from '~/telegram/screens/free-times';
import {
    askToMove,
    carryOutMove,
} from '~/workflows/staff-orders/move-with-question';
import { readInShort } from '~/workflows/staff-orders/read/order-in-short';
import { readPickupDay } from '~/workflows/staff-orders/read/pickup-days';

vi.mock('~/telegram/access', () => ({
    AskedKind: { Command: 'command' },
    openPersonal: vi.fn(),
    requireLowestRole: vi.fn(),
}));

vi.mock('~/workflows/staff-orders/move-with-question', () => ({
    askToMove: vi.fn(),
    carryOutMove: vi.fn(),
}));

vi.mock('~/workflows/staff-orders/read/find-record', () => ({
    findRecord: async () => ({ visible_number: 1042 }),
}));

vi.mock('~/workflows/staff-orders/read/order-in-short', () => ({
    readInShort: vi.fn(),
}));

vi.mock('~/workflows/staff-orders/read/pickup-days', () => ({
    readFreeTimes: async () => [],
    readPickupDay: vi.fn(),
}));

const TODAY = '2027-01-09';
const TOMORROW = '2027-01-10';
const SECRET = 'invented-code';
const person = { id: 'staff_noor', name: 'Noor', role: Role.Owner };

function time(start: string, end: string, taken = 2, day = TODAY) {
    return {
        end,
        endsAt: momentOf(day, end).toISOString(),
        places: { maximum: 5, taken },
        start,
        startsAt: momentOf(day, start).toISOString(),
        state: taken < 5 ? PickupTimeState.Free : PickupTimeState.Full,
    };
}

function contextWith(words = ''): ShopContext {
    return {
        shop: {
            asked: { kind: 'command', name: 'verzet', words },
            person,
            scope: {} as MedusaContainer,
        },
    } as unknown as ShopContext;
}

const ask = async (): Promise<never> =>
    throwProblem(ProblemCode.NeedsConfirmation, {
        code: SECRET,
        expiresAt: '2027-01-09T16:35:00.000Z',
        lines: ['Van 18:00 naar 17:30.'],
        orders: null,
    });

const send = async (words: string) => {
    const screen = await verzet.command?.open(contextWith(words));
    return screen ? toText(screen) : '';
};

beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers({ now: new Date(`${TODAY}T10:00:00Z`) });
    vi.mocked(readInShort).mockResolvedValue([inventShort(1042)]);
    vi.mocked(readPickupDay).mockResolvedValue({
        closed: false,
        closes: '21:00',
        closing: null,
        day: TOMORROW,
        opens: '12:00',
        times: [
            time('17:30', '17:45', 2, TOMORROW),
            time('17:45', '18:00', 5, TOMORROW),
        ],
    });
    vi.mocked(askToMove).mockImplementation(ask);
});

afterEach(() => {
    vi.useRealTimers();
});

describe('the free times', () => {
    const order = inventShort(1042);

    it('shows six per page and leaves out the time of now', () => {
        const times = Array.from({ length: 8 }, (_, place) => {
            const hour = 13 + place;
            return time(`${hour}:00`, `${hour}:15`);
        });
        const screen = freeTimesScreen(order, TODAY, times, TODAY, 1);
        const text = toText(screen);
        expect(text).toContain('[13:00 · 3 vrij]');
        expect(text).not.toContain('[18:00');
        expect(text).toContain('[Pagina 1/2]');
        expect(text).not.toContain('Vorige dag');
        expect(screen.rows).toHaveLength(3);
    });

    it('says when a day has none, and goes both ways', () => {
        const text = toText(freeTimesScreen(order, TOMORROW, [], TODAY, 1));
        expect(text).toContain('Geen vrije afhaalmomenten op deze dag.');
        expect(text).toContain('[‹ Vorige dag]');
        expect(text).toContain('[Volgende dag ›]');
    });
});

describe('/verzet', () => {
    it('asks at once with a day and a time', async () => {
        const text = await send('1042 morgen 17.30');
        expect(text).toContain('[Ja, verzet naar 17:30]');
        expect(askToMove).toHaveBeenCalledExactlyOnceWith(
            expect.anything(),
            { channel: Channel.Telegram, person },
            'order_1042',
            {
                pickup: { day: TOMORROW, end: '17:45', start: '17:30' },
                seenStart: momentOf(TODAY, '18:00').toISOString(),
                seenState: OrderState.Received,
            },
        );
    });

    it('says otherwise for a full time', async () => {
        expect(await send('1042 morgen 1745')).toContain('[Toch inplannen…]');
    });

    it('says that a day has passed and shows today', async () => {
        const text = await send('1042 8-1-2027');
        expect(text).toContain('8 jan 2027 is al voorbij. Je ziet vandaag.');
        expect(await send('1042 morgen')).not.toContain('Je ziet');
        expect(await send('1042')).not.toContain('Je ziet');
    });

    it('refuses a time outside the hours', async () => {
        const text = await send('1042 morgen 23:00');
        expect(text).toContain('kan de klant niet afhalen');
        expect(askToMove).not.toHaveBeenCalled();
    });

    it('refuses an order that is picked up', async () => {
        vi.mocked(readInShort).mockResolvedValue([
            inventShort(1042, undefined, { state: OrderState.PickedUp }),
        ]);
        expect(await send('1042')).toContain('kan niet worden verzet');
    });

    it.each(['', 'morgen', '1042 ooit', '1042 morgen laat'])(
        'explains itself after "%s"',
        async (words) => {
            expect(await send(words)).toContain('/verzet 1652 morgen 17:30');
        },
    );
});

describe('confirming', () => {
    const work = freeTimes.actions?.[0]?.afterConfirming;

    it('asks again when the time filled up in between', async () => {
        vi.mocked(carryOutMove).mockImplementationOnce(ask);
        const screen =
            work && 'carryOut' in work
                ? await work.carryOut(contextWith(), {})
                : null;
        expect(screen && toText(screen)).toContain('[Ja, toch inplannen]');
    });

    it('reminds to tell the customer', async () => {
        vi.mocked(carryOutMove).mockResolvedValueOnce({
            key: 'invented-key',
            orderId: 'order_1042',
            otherPreorderDay: false,
            overTheLimit: false,
            pickup: { day: TOMORROW, end: '17:45', start: '17:30' },
            seenStart: momentOf(TODAY, '18:00').toISOString(),
            seenState: OrderState.Received,
        });
        const screen =
            work && 'carryOut' in work
                ? await work.carryOut(contextWith(), {})
                : null;
        expect(screen && toText(screen)).toContain(
            'Geef de nieuwe tijd zelf door aan de klant.',
        );
    });
});
