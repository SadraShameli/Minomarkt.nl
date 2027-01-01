import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import { PointsSettings } from '@minomarkt/shared/settings/points';
import { PointsQuestion } from '@minomarkt/shared/shapes/account';
import {
    PointsExpiry,
    PointsKind,
    PointsState,
} from '@minomarkt/shared/values/order';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ORDERS_MODULE } from '~/modules/orders/index';
import { POINTS_MODULE } from '~/modules/points/index';
import { readPoints } from '~/workflows/account/read-points';

const settings = vi.hoisted((): { expiry?: string } => ({}));

vi.mock('~/modules/system/settings/read', () => ({
    readSettings: async () => PointsSettings.parse(settings),
}));

const ME = 'cus_me';

interface Entry {
    readonly created_at: Date;
    readonly expires_at: Date | null;
    readonly id: string;
    readonly kind: PointsKind;
    readonly order_id: string | null;
    readonly point_value: number | null;
    readonly points: number;
    readonly state: PointsState;
}

let entries: Entry[];

function entry(
    day: number,
    kind: PointsKind,
    points: number,
    changes: Partial<Entry> = {},
): Entry {
    return {
        created_at: new Date(Date.UTC(2027, 0, day, 12)),
        expires_at: null,
        id: `entry_${day}`,
        kind,
        order_id: null,
        point_value: null,
        points,
        state: PointsState.Final,
        ...changes,
    };
}

const parts: Record<string, unknown> = {
    [ContainerRegistrationKeys.QUERY]: {
        graph: async ({
            filters,
        }: {
            filters: { customer_id: string; id: string[] };
        }) => ({
            data: filters.id
                .filter(
                    (id) => id === 'order_mine' && filters.customer_id === ME,
                )
                .map((id) => ({ id })),
        }),
    },
    [ORDERS_MODULE]: {
        listOrderRecords: async ({ order_id }: { order_id: string[] }) =>
            order_id.map((id) => ({ order_id: id, visible_number: 1042 })),
    },
    [POINTS_MODULE]: {
        listPointsEntries: async () => entries,
    },
};
const scope = {
    resolve: (name: string) => parts[name],
} as unknown as MedusaContainer;

function read(question: object = {}) {
    return readPoints(scope, ME, PointsQuestion.parse(question));
}

beforeEach(() => {
    delete settings.expiry;
    entries = [
        entry(1, PointsKind.Earned, 70, { order_id: 'order_mine' }),
        entry(2, PointsKind.Redeemed, -50, { point_value: 400 }),
        entry(3, PointsKind.Earned, 8, { state: PointsState.Pending }),
        entry(4, PointsKind.Redeemed, -10, { state: PointsState.Held }),
        entry(5, PointsKind.Earned, 99, { state: PointsState.Void }),
        entry(6, PointsKind.Expired, -5, { order_id: 'order_other' }),
    ];
});

describe('the points of a customer', () => {
    it('show pending ones first and end at the balance', async () => {
        const { balance, entries: shown, pending, total } = await read();
        expect(shown.map(({ balance: after, id }) => [id, after])).toEqual([
            ['entry_3', null],
            ['entry_6', 15],
            ['entry_2', 20],
            ['entry_1', 70],
        ]);
        expect({ balance, pending, total }).toEqual({
            balance: 15,
            pending: 8,
            total: 4,
        });
        const sum = shown
            .filter((one) => !one.pending)
            .reduce((all, { points }) => all + points, 0);
        expect(sum).toBe(balance);
    });

    it('have the value they had when they were spent', async () => {
        const { entries: shown } = await read();
        expect(shown.map(({ id, valueCents }) => [id, valueCents])).toEqual([
            ['entry_3', 40],
            ['entry_6', -25],
            ['entry_2', -200],
            ['entry_1', 350],
        ]);
    });

    it('name only an own order', async () => {
        const { entries: shown } = await read();
        expect(shown.map(({ id, orderNumber }) => [id, orderNumber])).toEqual([
            ['entry_3', null],
            ['entry_6', null],
            ['entry_2', null],
            ['entry_1', '1042'],
        ]);
    });

    it('keep their balance when one kind is chosen', async () => {
        const { entries: shown, total } = await read({ kind: 'earned' });
        expect(shown.map(({ balance, id }) => [id, balance])).toEqual([
            ['entry_3', null],
            ['entry_1', 70],
        ]);
        expect(total).toBe(2);
    });

    it('come ten at a time', async () => {
        entries = Array.from({ length: 12 }, (_, index) =>
            entry(index + 1, PointsKind.Earned, 1),
        );
        const { entries: shown, total } = await read({ page: '2' });
        expect(shown.map(({ id }) => id)).toEqual(['entry_2', 'entry_1']);
        expect(total).toBe(12);
    });

    it('tell the day on which the next ones expire', async () => {
        settings.expiry = PointsExpiry.Rolling;
        entries = [
            entry(1, PointsKind.Earned, 12, {
                expires_at: new Date('2027-06-30T22:30:00Z'),
            }),
            entry(2, PointsKind.Earned, 8, {
                expires_at: new Date('2027-08-01T12:00:00Z'),
            }),
        ];
        expect((await read()).nextExpiry).toEqual({
            day: '2027-07-01',
            points: 12,
        });
    });
});
