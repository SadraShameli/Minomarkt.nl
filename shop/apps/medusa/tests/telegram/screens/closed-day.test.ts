import type { MedusaContainer } from '@medusajs/framework/types';
import { momentOf } from '@minomarkt/shared/dates';
import { ProblemCode } from '@minomarkt/shared/problems';
import { PickupSettings } from '@minomarkt/shared/settings/pickup';
import { PointsSettings } from '@minomarkt/shared/settings/points';
import type { PickupDay } from '@minomarkt/shared/shapes/pickup';
import { PickupTimeState } from '@minomarkt/shared/values/order';
import { Channel, Role } from '@minomarkt/shared/values/people';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { throwProblem } from '../../../src/lib/problem.ts';
import { pickupScreen } from '../../../src/telegram/commands/afhalen.ts';
import sluiten from '../../../src/telegram/commands/sluiten.ts';
import type { ShopContext } from '../../../src/telegram/context.ts';
import { toText } from '../../../src/telegram/screen-text.ts';
import closedDay, {
    closedDayScreen,
} from '../../../src/telegram/screens/closed-day.ts';
import {
    askToClose,
    carryOutReopening,
} from '../../../src/workflows/staff-orders/confirm-day.ts';
import { readPickupDay } from '../../../src/workflows/staff-orders/read/pickup-days.ts';
import { inventShort } from '../invent-short.ts';

vi.mock('../../../src/telegram/access.ts', () => ({
    AskedKind: { Command: 'command' },
    openPersonal: vi.fn(),
    requireLowestRole: vi.fn(),
}));

vi.mock(
    '../../../src/workflows/staff-orders/confirm-day.ts',
    async () => {
        const { CloseDayInput } = await import(
            '@minomarkt/shared/shapes/pickup'
        );
        return {
            askToClose: vi.fn(),
            askToReopen: vi.fn(),
            carryOutClosing: vi.fn(),
            carryOutReopening: vi.fn(),
            ClosingReason: CloseDayInput.shape.reason,
            readDayForStaff: vi.fn(),
        };
    },
);

vi.mock('../../../src/workflows/staff-orders/read/pickup-days.ts', () => ({
    readClosings: vi.fn(),
    readPickupDay: vi.fn(),
}));

const TODAY = '2027-01-09';
const TOMORROW = '2027-01-10';
const noor = { id: 'staff_noor', name: 'Noor', role: Role.Owner };
const owner = { isOwner: true, today: TODAY };
const staff = { isOwner: false, today: TODAY };

const open: PickupDay = {
    closed: false,
    closes: '21:00',
    closing: null,
    day: TODAY,
    opens: '12:00',
    times: [2, 5].map((taken, place) => ({
        end: `18:${place}5`,
        endsAt: momentOf(TODAY, `18:${place}5`).toISOString(),
        places: { maximum: 5, taken },
        start: `18:${place}0`,
        startsAt: momentOf(TODAY, `18:${place}0`).toISOString(),
        state: taken < 5 ? PickupTimeState.Free : PickupTimeState.Full,
    })),
};
const closed: PickupDay = {
    closed: true,
    closes: null,
    closing: { person: noor, reason: 'Vakantie' },
    day: TOMORROW,
    opens: null,
    times: [],
};

const toTell = [1042, 1043, 1044, 1045].map((number) => ({
    isMoved: false,
    isTold: number === 1042,
    order: inventShort(number, [TOMORROW, '18:00', '18:15']),
}));

function contextWith(words = ''): ShopContext {
    return {
        shop: {
            asked: { kind: 'command', name: 'sluiten', words },
            person: noor,
            scope: {} as MedusaContainer,
        },
    } as unknown as ShopContext;
}

const send = async (words: string) => {
    const screen = await sluiten.command?.open(contextWith(words));
    return screen ? toText(screen) : '';
};

beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers({ now: new Date(`${TODAY}T10:00:00Z`) });
    vi.mocked(readPickupDay).mockResolvedValue(closed);
});

afterEach(() => {
    vi.useRealTimers();
});

describe('the orders of a closed day', () => {
    it('is private, three per page, and says that staff tell it', () => {
        const screen = closedDayScreen({ day: closed, toTell }, owner, 1);
        const text = toText(screen);
        expect(screen.isPrivate).toBe(true);
        expect(text).toContain('gesloten · Vakantie · door Noor');
        expect(text).toContain('Betrokken bestellingen (4)');
        expect(text).toContain('klant weet het');
        expect(text).toContain('Geef een gewijzigde afhaaltijd zelf door');
        expect(text).toContain('[#1042] [Contact] [Verzetten]');
        expect(text).not.toContain('#1045');
        expect(text).toContain('[Pagina 1/2]');
        expect(text).toContain('[Heropenen…]');
    });

    it('gives staff no moving or reopening', () => {
        const text = toText(
            closedDayScreen({ day: closed, toTell }, staff, 1),
        );
        expect(text).toContain('[Contact]');
        expect(text).not.toContain('Verzetten');
        expect(text).not.toContain('Heropenen');
    });

    it('says when there are no orders or no closing', () => {
        const none = { day: closed, toTell: [] };
        expect(toText(closedDayScreen(none, owner, 1))).toContain(
            'Er staan geen actieve bestellingen op deze dag.',
        );
        expect(
            toText(closedDayScreen({ day: open, toTell: [] }, owner, 1)),
        ).toContain('Er is geen actieve sluiting voor deze afhaaldag.');
    });

    it('names the hours after reopening', async () => {
        vi.mocked(carryOutReopening).mockResolvedValueOnce({
            day: TODAY,
            key: 'invented-key',
        });
        vi.mocked(readPickupDay).mockResolvedValueOnce(open);
        const work = closedDay.actions?.[0]?.afterConfirming;
        const screen = await work?.carryOut(contextWith(), {});
        expect(screen && toText(screen)).toContain('van 12:00 tot 21:00');
    });
});

describe('/afhalen', () => {
    const facts = {
        day: open,
        pickup: PickupSettings.parse({}),
        planned: [
            {
                closed: true,
                closes: null,
                day: TOMORROW,
                opens: null,
                person: noor,
                reason: 'Vakantie',
            },
            {
                closed: false,
                closes: '18:00',
                day: '2027-01-12',
                opens: '12:00',
                person: null,
                reason: '',
            },
        ],
        points: PointsSettings.parse({}),
    };

    it('shows places, closings with who and why, and the rules', () => {
        const text = toText(pickupScreen(facts, owner, 1));
        expect(text).toContain('3 van de 5 plaatsen vrij');
        expect(text).toContain('18:10–18:15 · vol');
        expect(text).toContain('gesloten · Vakantie · door Noor');
        expect(text).toContain('12:00–18:00 · vaste uitzondering');
        expect(text).toContain('Een afhaalmoment duurt 15 minuten.');
        expect(text).toContain('Deze dag sluiten…');
        expect(text.match(/\[Betrokken bestellingen/g)).toHaveLength(1);
        expect(text).not.toContain('Vorige dag');
    });

    it('stops at the last day customers can choose', () => {
        const last = { ...open, day: '2027-01-15' };
        const text = toText(pickupScreen({ ...facts, day: last }, staff, 1));
        expect(text).toContain('[‹ Vorige dag]');
        expect(text).not.toContain('Volgende dag');
        expect(text).not.toContain('Deze dag sluiten');
    });

    it('says when nothing is planned', () => {
        expect(
            toText(pickupScreen({ ...facts, planned: [] }, staff, 1)),
        ).toContain('Er staan geen extra sluitingen gepland.');
    });
});

describe('/sluiten', () => {
    it('asks first, with the reason', async () => {
        vi.mocked(askToClose).mockImplementationOnce(async () =>
            throwProblem(ProblemCode.NeedsConfirmation, {
                code: 'invented-code',
                expiresAt: '2027-01-09T10:05:00.000Z',
                lines: ['Reden: Lang weekend'],
                orders: null,
            }),
        );
        const text = await send('morgen Lang weekend');
        expect(text).toContain('Reden: Lang weekend');
        expect(text).toContain('[‹ Nee, terug] [Ja, sluit 10 jan 2027]');
        expect(askToClose).toHaveBeenCalledExactlyOnceWith(
            expect.anything(),
            { channel: Channel.Telegram, person: noor },
            TOMORROW,
            'Lang weekend',
        );
    });

    it('says that a day is closed already, by whom and why', async () => {
        vi.mocked(askToClose).mockImplementationOnce(async () =>
            throwProblem(ProblemCode.AlreadyDone, {
                at: null,
                person: 'Noor',
                state: null,
            }),
        );
        const text = await send('morgen');
        expect(text).toContain('10 jan 2027 is al gesloten voor afhalen.');
        expect(text).toContain('Vakantie · door Noor');
        expect(text).toContain('[Betrokken bestellingen]');
    });

    it.each(['', 'ooit', `morgen ${'a'.repeat(121)}`])(
        'explains itself after "%s"',
        async (words) => {
            expect(await send(words)).toContain('/sluiten 2026-12-24 reden');
            expect(askToClose).not.toHaveBeenCalled();
        },
    );
});
