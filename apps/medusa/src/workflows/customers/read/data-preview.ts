import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys, Modules } from '@medusajs/framework/utils';
import { DetailFault, ProblemCode } from '@minomarkt/shared/problems';
import { z } from 'zod';

import { throwProblem } from '~/lib/problem';
import { textOrNull } from '~/lib/text-or-null';
import { ORDERS_MODULE } from '~/modules/orders/index';
import type { OrdersService } from '~/modules/orders/service';
import { readOpenOrderIds } from '~/workflows/account/privacy-request';
import { exportPersonData } from '~/workflows/customers/erase/index';
import type { PersonData } from '~/workflows/customers/erase/source';
import {
    type AskedPerson,
    questionOf,
} from '~/workflows/customers/privacy-question';

import {
    findPersonData,
    type FoundPersonData,
    type OrderToChoose,
} from './person-data';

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
        name: textOrNull(account?.name) ?? orders[0]?.name ?? '',
        orders,
        parts: parts.map(({ records, title }) => ({
            count: records.length,
            title,
        })),
        samePhone,
    };
}
