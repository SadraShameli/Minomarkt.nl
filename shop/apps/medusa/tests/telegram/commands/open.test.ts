import { OrderState } from '@minomarkt/shared/values/order';
import { describe, expect, it, vi } from 'vitest';

import { openScreen } from '../../../src/telegram/commands/open.ts';
import { todayScreen } from '../../../src/telegram/commands/vandaag.ts';
import { toText } from '../../../src/telegram/screen-text.ts';
import {
    BoardFilter,
    BoardShown,
    boardOfDay,
    boardOfOpen,
} from '../../../src/workflows/staff-orders/read/board.ts';
import { inventShort } from '../invent-short.ts';

vi.mock('../../../src/telegram/access.ts', () => ({
    AskedKind: { Command: 'command' },
    openPersonal: vi.fn(),
}));

const TODAY = '2027-01-09';

function open(
    orders: ReturnType<typeof inventShort>[],
    filter: BoardFilter,
    now: string,
    page = 1,
) {
    return openScreen(
        { broken: [], open: boardOfOpen(orders, filter, new Date(now)) },
        filter,
        page,
    );
}

describe('/open', () => {
    const orders = [
        inventShort(1, [TODAY, '12:00', '12:15']),
        inventShort(2, [TODAY, '12:15', '12:30'], { state: OrderState.Ready }),
        inventShort(3, [TODAY, '18:00', '18:15'], { customerNote: 'Graag uit' }),
        inventShort(4, ['2027-01-11', '12:00', '12:15']),
        inventShort(5, undefined, { pickup: null }),
        inventShort(6, ['2027-01-07', '12:00', '12:15']),
    ];

    it('shows the six groups in their order, with number and value', () => {
        const text = toText(open(orders, 'all', `${TODAY}T13:00:00Z`));
        const headings = [
            'Openstaande bestellingen · 6 bestellingen',
            'nog niet klaar · 1',
            'klaar en wacht op klant · 1',
            'Vandaag · 1',
            'Na vandaag · 1',
            'Zonder afhaaltijd · 1',
            'Eerder blijven staan · 1',
        ].map((heading) => text.indexOf(heading));
        expect(headings).not.toContain(-1);
        expect(headings).toEqual(headings.toSorted((one, two) => one - two));
        expect(text).toContain('Anna V.');
        expect(text).toMatch(/#3 .* 💬/);
        expect(text).not.toContain('Graag uit');
    });

    it('keeps the filter in the pages and the refresh', () => {
        const many = Array.from({ length: 9 }, (_, place) =>
            inventShort(place + 1, [TODAY, '18:00', '18:15']),
        );
        const screen = open(many, 'laterToday', `${TODAY}T10:00:00Z`, 2);
        expect(screen.pages).toMatchObject({
            page: 2,
            subject: 'laterToday',
            total: 2,
        });
        expect(screen.items).toHaveLength(1);
        expect(screen.back?.[2]).toMatchObject({
            data: '2:s:op:laterToday:2',
        });
    });

    it.each([
        ['just before two hours', '2027-01-09T14:59:00Z', 0],
        ['within two hours', '2027-01-09T15:01:00Z', 1],
        ['too late today', '2027-01-09T17:16:00Z', 1],
        ['after midnight', '2027-01-09T23:01:00Z', 0],
    ])('"Nu" %s', (_name, now, count) => {
        const evening = [inventShort(1, [TODAY, '18:00', '18:15'])];
        expect(open(evening, 'now', now).items).toHaveLength(count);
    });

    it('counts real hours when the clock changes', () => {
        const night = [inventShort(1, ['2027-03-28', '03:30', '03:45'])];
        expect(open(night, 'now', '2027-03-27T23:29:00Z').items).toEqual([]);
        expect(open(night, 'now', '2027-03-27T23:31:00Z').items).toHaveLength(
            1,
        );
    });

    it('says when a list is empty', () => {
        expect(toText(open([], 'now', `${TODAY}T13:00:00Z`))).toContain(
            'Geen open bestellingen in dit overzicht.',
        );
    });
});

describe('/vandaag', () => {
    const now = new Date(`${TODAY}T13:00:00Z`);
    const today = (orders: ReturnType<typeof inventShort>[], tab: BoardShown) =>
        todayScreen(
            {
                broken: [],
                day: boardOfDay(TODAY, orders, BoardShown.All),
            },
            tab,
            1,
            now,
        );

    it('shows value, late orders, times and the busiest hour', () => {
        const text = toText(
            today(
                [
                    inventShort(1, [TODAY, '12:00', '12:15']),
                    inventShort(2, [TODAY, '18:00', '18:15']),
                    inventShort(3, [TODAY, '18:15', '18:30'], {
                        state: OrderState.PickedUp,
                    }),
                ],
                'open',
            ),
        );
        expect(text).toContain('3 bestellingen');
        expect(text).toContain('1 nog niet klaar na afhaaltijd');
        expect(text).toContain('van 12:00 tot 18:30');
        expect(text).toContain('Drukste uur 18:00 (2)');
        expect(text).toContain('Openstaand · 2');
        expect(text).not.toContain('#3');
    });

    it('shows no name of a finished order', () => {
        const done = inventShort(3, undefined, { state: OrderState.PickedUp });
        const text = toText(today([done], 'finished'));
        expect(text).toContain('#3');
        expect(text).not.toContain('Anna');
    });

    it('says when nothing is planned', () => {
        const text = toText(today([], 'open'));
        expect(text).toContain('Er staan nog geen bestellingen gepland');
        expect(text).not.toContain('Afgerond');
    });
});
