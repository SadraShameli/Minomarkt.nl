import type { MedusaContainer } from '@medusajs/framework/types';
import {
    ContainerRegistrationKeys,
    Modules,
} from '@medusajs/framework/utils';
import { DetailFault, ProblemCode } from '@minomarkt/shared/problems';
import { OrderState, RefundState } from '@minomarkt/shared/values/order';
import { z } from 'zod';

import { throwProblem } from '../../../lib/problem.ts';
import { ORDERS_MODULE } from '../../../modules/orders/index.ts';
import type { OrdersService } from '../../../modules/orders/service.ts';
import { PAYMENTS_MODULE } from '../../../modules/payments/index.ts';
import type { PaymentsService } from '../../../modules/payments/service.ts';
import { exportPersonData } from '../erase/index.ts';
import type { PersonData } from '../erase/source.ts';
import { type AskedPerson, questionOf } from '../privacy-question.ts';
import {
    findPersonData,
    type FoundPersonData,
    type OrderToChoose,
} from './person-data.ts';

const NOT_FINISHED: readonly OrderState[] = [
    OrderState.WaitingForPayment,
    OrderState.PaymentExpired,
    OrderState.Received,
    OrderState.Preparing,
    OrderState.Ready,
    OrderState.CancelRequested,
];

const REFUND_ENDED: readonly RefundState[] = [
    RefundState.Done,
    RefundState.Failed,
];

const Contacts = z.array(
    z.object({
        id: z.string(),
        shipping_address: z
            .object({
                first_name: z.string().nullish(),
                last_name: z.string().nullish(),
            })
            .nullish(),
    }),
);

export interface FoundOrder extends OrderToChoose {
    readonly isOpen: boolean;
}

export interface DataPreview {
    readonly hasAccount: boolean;
    readonly name: string;
    readonly orders: readonly FoundOrder[];
    readonly parts: readonly {
        readonly count: number;
        readonly title: string;
    }[];
    readonly samePhone: readonly OrderToChoose[];
}

export async function readOpenOrderIds(
    scope: MedusaContainer,
    orderIds: readonly string[],
): Promise<ReadonlySet<string>> {
    if (orderIds.length === 0) {
        return new Set();
    }
    const [records, refunds] = await Promise.all([
        scope
            .resolve<OrdersService>(ORDERS_MODULE)
            .listOrderRecords(
                { order_id: [...orderIds], state: [...NOT_FINISHED] },
                { select: ['id', 'order_id'] },
            ),
        scope
            .resolve<PaymentsService>(PAYMENTS_MODULE)
            .listRefundRecords(
                {
                    order_id: [...orderIds],
                    state: { $nin: [...REFUND_ENDED] },
                },
                { select: ['id', 'order_id'] },
            ),
    ]);
    return new Set([...records, ...refunds].map((row) => row.order_id));
}

async function readOwnOrders(
    scope: MedusaContainer,
    orderIds: readonly string[],
): Promise<FoundOrder[]> {
    if (orderIds.length === 0) {
        return [];
    }
    const [records, { data }, open] = await Promise.all([
        scope
            .resolve<OrdersService>(ORDERS_MODULE)
            .listOrderRecords(
                { order_id: [...orderIds] },
                { order: { placed_at: 'DESC' } },
            ),
        scope.resolve(ContainerRegistrationKeys.QUERY).graph({
            entity: 'order',
            fields: [
                'id',
                'shipping_address.first_name',
                'shipping_address.last_name',
            ],
            filters: { id: [...orderIds] },
        }),
        readOpenOrderIds(scope, orderIds),
    ]);
    const names = new Map(
        Contacts.parse(data).map(({ id, shipping_address: contact }) => [
            id,
            [contact?.first_name, contact?.last_name].filter(Boolean).join(' '),
        ]),
    );
    return records.map(({ order_id: id, visible_number: number }) => ({
        id,
        isOpen: open.has(id),
        name: names.get(id) ?? '',
        number: String(number),
    }));
}

async function readAccount(
    scope: MedusaContainer,
    { customerIds }: PersonData,
): Promise<{ readonly name: string } | null> {
    if (customerIds.length === 0) {
        return null;
    }
    const [account] = await scope
        .resolve(Modules.CUSTOMER)
        .listCustomers(
            { has_account: true, id: [...customerIds] },
            { take: 1 },
        );
    return account
        ? {
              name: [account.first_name, account.last_name]
                  .filter(Boolean)
                  .join(' '),
          }
        : null;
}

export interface CheckedPerson extends FoundPersonData {
    readonly hasAccount: boolean;
}

export async function findCheckedPerson(
    scope: MedusaContainer,
    asked: AskedPerson,
): Promise<CheckedPerson> {
    const found = await findPersonData(scope, questionOf(asked));
    const hasAccount = (await readAccount(scope, found.person)) !== null;
    if (!hasAccount && !asked.isChecked) {
        return throwProblem(ProblemCode.DetailsMissing, {
            fields: [{ fault: DetailFault.Required, field: 'isChecked' }],
        });
    }
    return { ...found, hasAccount };
}

export async function previewPersonData(
    scope: MedusaContainer,
    asked: AskedPerson,
): Promise<DataPreview> {
    const question = questionOf(asked);
    const [{ person, samePhone }, whole] = await Promise.all([
        findPersonData(scope, question),
        findPersonData(scope, { ...question, leaveOut: [] }),
    ]);
    const [account, orders, parts] = await Promise.all([
        readAccount(scope, person),
        readOwnOrders(scope, whole.person.orderIds),
        exportPersonData(scope, person),
    ]);
    return {
        hasAccount: account !== null,
        name: account?.name || (orders[0]?.name ?? ''),
        orders,
        parts: parts.map(({ records, title }) => ({
            count: records.length,
            title,
        })),
        samePhone,
    };
}
