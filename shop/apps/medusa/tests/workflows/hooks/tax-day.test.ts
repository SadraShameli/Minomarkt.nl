import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import { BookingState, VatDay } from '@minomarkt/shared/values/order';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { LEDGER_MODULE } from '~/modules/ledger/index';
import { ORDERS_MODULE } from '~/modules/orders/index';
import { PICKUP_MODULE } from '~/modules/pickup/index';
import { VatContext } from '~/modules/vat/service';
import {
    readVatOfCart,
    readVatOfOrder,
} from '~/workflows/hooks/tax-day';

const { ordering } = vi.hoisted(() => ({ ordering: { vatDay: '' } }));

vi.mock('~/modules/system/settings/read', () => ({
    readSettings: async () => ordering,
}));

const OLD_RATES = { low: 900, high: 2100 };
const NEW_RATES = { low: 1000, high: 2100 };

interface Shop {
    readonly bookings?: readonly object[];
    readonly metadata?: Record<string, unknown> | null;
    readonly records?: readonly object[];
}

function makeScope({
    bookings = [],
    metadata = null,
    records = [],
}: Shop): MedusaContainer {
    const parts: Record<string, unknown> = {
        [ContainerRegistrationKeys.QUERY]: {
            graph: async ({ entity }: { entity: string }) => ({
                data:
                    entity === 'cart' ? [{ metadata }] : [{ id: 'prod_dep' }],
            }),
        },
        [LEDGER_MODULE]: {
            readRates: async (day: string) =>
                day < '2027-01-01' ? OLD_RATES : NEW_RATES,
        },
        [ORDERS_MODULE]: { listOrderRecords: async () => records },
        [PICKUP_MODULE]: { listPickupBookings: async () => bookings },
    };
    return {
        resolve: (name: string) => parts[name],
    } as unknown as MedusaContainer;
}

function withPickup(day: string) {
    return { shop: { pickup: { day, start: '17:00', end: '17:15' } } };
}

beforeEach(() => {
    vi.useFakeTimers({ now: new Date('2026-12-30T12:00:00.000Z') });
    ordering.vatDay = VatDay.OrderDay;
});

afterEach(() => {
    vi.useRealTimers();
});

describe('the VAT of a cart', () => {
    it('counts today when the day of ordering counts', async () => {
        const scope = makeScope({ metadata: withPickup('2027-01-02') });
        const vat = await readVatOfCart(scope, 'cart_1');
        expect(vat).toEqual({
            taxDay: '2026-12-30',
            rates: OLD_RATES,
            depositProductId: 'prod_dep',
        });
        expect(VatContext.parse(vat)).toEqual(vat);
    });

    it('is on the Dutch day around midnight', async () => {
        vi.setSystemTime(new Date('2026-12-31T23:30:00.000Z'));
        const vat = await readVatOfCart(makeScope({}), 'cart_1');
        expect(vat.taxDay).toBe('2027-01-01');
        expect(vat.rates).toEqual(NEW_RATES);
    });

    it('counts the chosen day when the pickup day counts', async () => {
        ordering.vatDay = VatDay.PickupDay;
        const scope = makeScope({ metadata: withPickup('2027-01-02') });
        const vat = await readVatOfCart(scope, 'cart_1');
        expect(vat.taxDay).toBe('2027-01-02');
        expect(vat.rates).toEqual(NEW_RATES);
    });

    it.each([
        ['has no notes', null],
        ['has no time yet', { shop: { pickup: null } }],
    ])('counts today when the cart %s', async (_name, metadata) => {
        ordering.vatDay = VatDay.PickupDay;
        const vat = await readVatOfCart(makeScope({ metadata }), 'cart_1');
        expect(vat.taxDay).toBe('2026-12-30');
    });
});

describe('the VAT of an order', () => {
    const records = [{ placed_at: new Date('2026-12-30T12:00:00.000Z') }];

    it('keeps its rate when it changes after a new rate came in', async () => {
        vi.setSystemTime(new Date('2027-01-05T12:00:00.000Z'));
        const vat = await readVatOfOrder(makeScope({ records }), 'order_1');
        expect(vat.taxDay).toBe('2026-12-30');
        expect(vat.rates).toEqual(OLD_RATES);
    });

    it('follows its booking when the pickup day counts', async () => {
        ordering.vatDay = VatDay.PickupDay;
        const bookings = [
            { day: '2026-12-31', state: BookingState.Freed },
            { day: '2027-01-02', state: BookingState.Active },
        ];
        const scope = makeScope({ bookings, records });
        const vat = await readVatOfOrder(scope, 'order_1');
        expect(vat.taxDay).toBe('2027-01-02');
    });

    it('takes the last booking when every one is freed', async () => {
        ordering.vatDay = VatDay.PickupDay;
        const bookings = [
            { day: '2027-01-03', state: BookingState.Freed },
            { day: '2026-12-31', state: BookingState.Freed },
        ];
        const vat = await readVatOfOrder(makeScope({ bookings }), 'order_1');
        expect(vat.taxDay).toBe('2027-01-03');
    });

    it.each([VatDay.OrderDay, VatDay.PickupDay])(
        'never falls back to today with %s',
        async (vatDay) => {
            ordering.vatDay = vatDay;
            await expect(
                readVatOfOrder(makeScope({}), 'order_1'),
            ).rejects.toThrow('Order order_1 has no');
        },
    );
});
