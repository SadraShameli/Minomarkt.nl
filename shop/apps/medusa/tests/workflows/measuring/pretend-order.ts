import { asValue } from '@medusajs/framework/awilix';
import type { MedusaContainer } from '@medusajs/framework/types';
import {
    ContainerRegistrationKeys,
    createMedusaContainer,
    Modules,
} from '@medusajs/framework/utils';
import {
    AmountPart,
    OrderState,
    PayMethod,
    PaymentState,
    WayToPay,
} from '@minomarkt/shared/values/order';
import { Channel, MeasuringChoice } from '@minomarkt/shared/values/people';
import { vi } from 'vitest';

import { ORDERS_MODULE } from '../../../src/modules/orders/index.ts';
import { PAYMENTS_MODULE } from '../../../src/modules/payments/index.ts';
import { SYSTEM_MODULE } from '../../../src/modules/system/index.ts';
import { pretendClaims } from '../../lib/pretend-claims.ts';

type Row = Record<string, unknown>;

export const NOW = new Date('2027-01-09T12:00:00.000Z');
export const ORDER = 'order_invented';

export function hoursAgo(hours: number): Date {
    return new Date(NOW.getTime() - hours * 3_600_000);
}

export const NOT_CHOSEN = {
    statistics: MeasuringChoice.NotChosen,
    marketing: false,
    clientId: '1234567890.1700000000',
    sessionId: '1700000001',
};

export const YES = {
    ...NOT_CHOSEN,
    statistics: MeasuringChoice.Yes,
    marketing: true,
    algoliaToken: 'anonymous-invented',
    algoliaClicks: [],
};

export function makeRecord(changes: Row = {}): Row {
    return {
        order_id: ORDER,
        state: OrderState.Received,
        visible_number: 1042,
        way_to_pay: WayToPay.Online,
        channel: Channel.Site,
        measuring: NOT_CHOSEN,
        placed_at: hoursAgo(1),
        received_at: hoursAgo(1),
        picked_up_at: null,
        ...changes,
    };
}

export function amountRow(changes: Row = {}): Row {
    return {
        line_item_id: 'line_1',
        amount: 2,
        name: 'Invented toast',
        part: AmountPart.Goods,
        net_cents: 2150,
        vat_cents: 177,
        ...changes,
    };
}

export class PretendOrder {
    readonly scope: MedusaContainer = createMedusaContainer();
    readonly track = vi.fn(async (_event: unknown) => {});
    readonly copies: Row[] = [];
    readonly addCopy = async (values: Row) => {
        this.copies.push({
            id: `outcopy_${this.copies.length + 1}`,
            attempts: 0,
            error: null,
            fingerprint: null,
            next_attempt_at: null,
            sent_at: null,
            ...values,
        });
    };
    records: Row[] = [makeRecord()];
    amounts: Row[] = [amountRow()];
    items: Row[] = [{ id: 'line_1', product_id: 'prod_1', metadata: null }];
    products: Row[] = [{ id: 'prod_1', metadata: { google_id: '17' } }];
    payments: Row[] = [
        { method: PayMethod.Ideal, state: PaymentState.Paid, attempt: 1 },
    ];
    cash: Row[] = [];
    recordFilters: Row = {};

    constructor() {
        this.scope.register({
            [ORDERS_MODULE]: asValue({
                listOrderRecords: async (filters: Row) => {
                    this.recordFilters = filters;
                    return this.records;
                },
                listOrderLineAmounts: async () => this.amounts,
            }),
            [PAYMENTS_MODULE]: asValue({
                listCashPayments: async () => this.cash,
                listMolliePayments: async () => this.payments,
            }),
            [SYSTEM_MODULE]: asValue({
                listOutsideCopies: async ({
                    service,
                    subject,
                }: {
                    service: string;
                    subject: string | string[];
                }) =>
                    this.copies.filter(
                        (row) =>
                            row.service === service &&
                            [subject].flat().includes(String(row.subject)),
                    ),
                createOutsideCopies: this.addCopy,
                ...pretendClaims(this.copies, this.addCopy),
                updateOutsideCopies: async ({ id, ...values }: Row) => {
                    const row = this.copies.find((copy) => copy.id === id);
                    Object.assign(row ?? {}, values);
                },
            }),
            [Modules.ANALYTICS]: asValue({
                getProvider: () => ({ track: this.track }),
            }),
            [ContainerRegistrationKeys.LOGGER]: asValue({ error: vi.fn() }),
            [ContainerRegistrationKeys.QUERY]: asValue({
                graph: async ({ entity }: { entity: string }) => ({
                    data:
                        entity === 'order'
                            ? [{ id: ORDER, items: this.items }]
                            : this.products,
                }),
            }),
        });
    }
}
