import type { MedusaContainer } from '@medusajs/framework/types';
import { ScreenCode } from '@minomarkt/emails/chat/buttons';
import { PointsSettings } from '@minomarkt/shared/settings/points';
import { PointsExpiry, PointsKind } from '@minomarkt/shared/values/order';
import { Role } from '@minomarkt/shared/values/people';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { openPersonal } from '../../../src/telegram/access.ts';
import puntenstats, {
    expiryScreen,
    pointsScreen,
} from '../../../src/telegram/commands/puntenstats.ts';
import type { ShopContext } from '../../../src/telegram/context.ts';
import { rowsOf } from '../../../src/telegram/screen.ts';
import { toText } from '../../../src/telegram/screen-text.ts';
import {
    type PointsFacts,
    readPointsFacts,
} from '../../../src/workflows/reports/read/points.ts';

vi.mock('@sentry/bun', () => ({ captureException: vi.fn() }));
vi.mock('../../../src/telegram/access.ts', () => ({
    AskedKind: { Command: 'command' },
    openPersonal: vi.fn(),
}));
vi.mock(
    '../../../src/workflows/reports/read/points.ts',
    async (load) => ({
        ...(await load<
            typeof import('../../../src/workflows/reports/read/points.ts')
        >()),
        readPointsFacts: vi.fn(),
    }),
);

const FACTS: PointsFacts = {
    below: [],
    expiries: {
        coming: [
            {
                at: new Date('2027-01-20T11:00:00.000Z'),
                customerId: 'cus_anna',
                points: 40,
            },
        ],
        unknown: 1,
    },
    kinds: [
        { bookings: 4, kind: PointsKind.Earned, points: 1200 },
        { bookings: 1, kind: PointsKind.Redeemed, points: -1 },
    ],
    names: new Map([
        ['cus_anna', 'Anna Voorbeeld'],
        ['cus_bram', 'Bram'],
    ]),
    open: {
        customers: 2,
        customersBelow: 1,
        points: 1500,
        pointsBelow: -5,
        worthCents: 7500,
    },
    period: { from: '2026-12-11', to: '2027-01-09' },
    settings: PointsSettings.parse({ expiry: PointsExpiry.Rolling }),
    top: [
        { customerId: 'cus_anna', points: 1000 },
        { customerId: 'cus_bram', points: 400 },
        { customerId: 'cus_gone', points: 100 },
    ],
};

function contextWith(words = ''): ShopContext {
    return {
        shop: {
            asked: { kind: 'command', name: 'puntenstats', words },
            person: { id: 'staff_1', role: Role.Owner },
            scope: {} as MedusaContainer,
        },
    } as unknown as ShopContext;
}

async function send(words: string): Promise<string> {
    const screen = await puntenstats.command?.open(contextWith(words));
    return screen ? toText(screen) : '';
}

const pressed = (subject: string, page = 1) =>
    puntenstats.screens?.[0]?.open(contextWith(), { page, subject });

const asked = () => vi.mocked(readPointsFacts).mock.calls[0]?.[1];

beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(readPointsFacts).mockResolvedValue(FACTS);
});

describe('the points of a period', () => {
    it('shows each kind, what is open and who has most', () => {
        const text = toText(pointsScreen(FACTS, 30));
        for (const part of [
            'Gespaard: +1.200 punten (4 boekingen)',
            'Ingewisseld: -1 punt (1 boeking)',
            'bij 2 klanten',
            '1 klant onder nul · -5 punten',
            'Anna Voorbeeld · 1.000',
            'Verwijderde klant · 100',
        ]) {
            expect(text).toContain(part);
        }
    });

    it('has a button per customer who is still there', () => {
        const buttons = rowsOf(pointsScreen(FACTS, 30))
            .flat()
            .flatMap((button) => ('data' in button ? [button.data] : []));
        expect(
            buttons.filter((data) =>
                data.startsWith(`2:s:${ScreenCode.Customer}:`),
            ),
        ).toEqual(['2:s:cu:cus_anna:', '2:s:cu:cus_bram:']);
    });

    it('says so when nothing was booked and saving is off', () => {
        const text = toText(
            pointsScreen(
                {
                    ...FACTS,
                    kinds: [],
                    settings: { ...FACTS.settings, enabled: false },
                },
                7,
            ),
        );
        expect(text).toContain('geen punten bijgeboekt of afgeschreven');
        expect(text).toContain('Sparen staat uit');
    });
});

describe('what expires soon', () => {
    it('names customer, points and day, and who is unknown', () => {
        const text = toText(expiryScreen(FACTS, 30, 1));
        expect(text).toContain('t/m 8 feb 2027');
        expect(text).toContain('Anna Voorbeeld · 40 punten · 20 jan 2027');
        expect(text).toContain('Voor 1 klant kon ik het verval niet bepalen');
    });

    it.each([
        [PointsExpiry.Never, 'Mino Punten vervallen nu niet.'],
        [PointsExpiry.Rolling, 'Er vervallen geen punten binnen 30 dagen.'],
    ])('says why there is nothing: %s', (expiry, text) => {
        const facts = {
            ...FACTS,
            expiries: { coming: [], unknown: 0 },
            settings: { ...FACTS.settings, enabled: true, expiry },
        };
        expect(toText(expiryScreen(facts, 30, 1))).toContain(text);
    });
});

describe('/puntenstats', () => {
    it.each([
        ['', 30],
        ['1', 1],
        ['365', 365],
    ])('takes "%s" as %i days', async (words, days) => {
        expect(await send(words)).toContain('Punten op klantaccounts');
        expect(asked()).toEqual({ days });
        expect(openPersonal).toHaveBeenCalledOnce();
    });

    it.each(['0', '366', 'veel'])('explains itself after "%s"', async (words) => {
        expect(await send(words)).toContain('1 tot en met 365');
        expect(readPointsFacts).not.toHaveBeenCalled();
    });

    it('opens the same period again from a button', async () => {
        const screen = await pressed('e90');
        expect(asked()).toEqual({ days: 90 });
        expect(screen?.title).toBe('Vervalt binnenkort');
    });

    it('is only for the owner', () => {
        expect(puntenstats.screens?.[0]?.role).toBe(Role.Owner);
    });
});
