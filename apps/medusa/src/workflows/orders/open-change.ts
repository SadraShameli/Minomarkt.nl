import type { MedusaContainer } from '@medusajs/framework/types';
import {
    ContainerRegistrationKeys,
    Modules,
    OrderChangeStatus,
    OrderChangeType,
} from '@medusajs/framework/utils';
import { LineAmounts, RateAmounts } from '@minomarkt/shared/shapes/amounts';
import { Cents, Day, Id } from '@minomarkt/shared/shapes/basics';
import { OrderedChoices } from '@minomarkt/shared/shapes/choices';
import { ChangeOrderInput } from '@minomarkt/shared/shapes/order';
import { WayToPay } from '@minomarkt/shared/values/order';
import { z } from 'zod';

import { idsOf } from '~/lib/ids-of';

const Pieces = z.int().nonnegative();

export const OpenChange = z.object({
    asked: ChangeOrderInput.pick({
        actor: true,
        channel: true,
        key: true,
        tellCustomer: true,
    }),
    changeId: Id,
    choices: z.array(
        z.object({
            choiceIds: z.array(Id),
            dishId: z.string(),
            lineId: Id,
            pieces: Pieces,
        }),
    ),
    dishesBefore: z.array(
        z.object({ lineId: Id, pieces: Pieces, variantId: Id }),
    ),
    isBooked: z.boolean(),
    lines: z.object({
        amounts: z.array(LineAmounts),
        lines: z.array(
            z.object({
                choices: OrderedChoices,
                depositInPriceCents: Cents,
                id: Id,
                name: z.string(),
            }),
        ),
        preorderDay: Day.nullable(),
    }),
    newCents: Cents,
    oldCents: Cents,
    orderId: Id,
    rows: z.array(RateAmounts),
    rowsOn: Day.nullable(),
    way: z.enum(WayToPay),
});
export type OpenChange = z.infer<typeof OpenChange>;

const SavedNote = z.object({ change: OpenChange });

const StoredChanges = z.array(
    z.object({
        created_at: z.coerce.date(),
        id: z.string(),
        metadata: SavedNote.nullable(),
        order_id: z.string(),
        status: z.string(),
    }),
);

const NOT_CONFIRMED: readonly string[] = [
    OrderChangeStatus.PENDING,
    OrderChangeStatus.REQUESTED,
];

const STOPPED = {
    change_type: 'edit',
    $or: [{ status: [...NOT_CONFIRMED] }, { metadata: { $ne: null } }],
};

const UNFINISHED_CREDIT = {
    change_type: OrderChangeType.CREDIT_LINE,
    status: [...NOT_CONFIRMED],
};

const OrdersOfChanges = z.array(z.object({ order_id: z.string() }));

export interface StoppedChange {
    readonly change: OpenChange | null;
    readonly id: string;
    readonly isConfirmed: boolean;
}

export async function saveChange(
    scope: MedusaContainer,
    change: OpenChange,
): Promise<void> {
    const saved = { id: change.changeId, metadata: { change } };
    await scope.resolve(Modules.ORDER).updateOrderChanges(saved);
}

export async function closeChange(
    scope: MedusaContainer,
    changeId: string,
): Promise<void> {
    const closed = { id: changeId, metadata: null };
    await scope.resolve(Modules.ORDER).updateOrderChanges(closed);
}

export async function removeUnfinishedCredit(
    scope: MedusaContainer,
    orderId: string,
): Promise<void> {
    const { data } = await scope
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({
            entity: 'order_change',
            fields: ['id'],
            filters: { ...UNFINISHED_CREDIT, order_id: orderId },
        });
    if (data.length > 0) {
        await scope.resolve(Modules.ORDER).deleteOrderChanges(idsOf(data));
    }
}

export async function readStoppedChanges(
    scope: MedusaContainer,
    orderId: string,
): Promise<StoppedChange[]> {
    const { data } = await scope
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({
            entity: 'order_change',
            fields: ['id', 'created_at', 'metadata', 'order_id', 'status'],
            filters: { ...STOPPED, order_id: orderId },
        });
    return StoredChanges.parse(data)
        .toSorted(
            (one, other) =>
                one.created_at.getTime() - other.created_at.getTime(),
        )
        .map(({ id, metadata, status }) => ({
            change: metadata?.change ?? null,
            id,
            isConfirmed: !NOT_CONFIRMED.includes(status),
        }));
}

export async function findChange(
    scope: MedusaContainer,
    orderId: string,
    changeId: string,
): Promise<OpenChange | null> {
    const changes = await readStoppedChanges(scope, orderId);
    return changes.find(({ id }) => id === changeId)?.change ?? null;
}

async function findOrdersOfChanges(
    scope: MedusaContainer,
    filters: object,
): Promise<string[]> {
    const { data } = await scope
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({ entity: 'order_change', fields: ['order_id'], filters });
    return [
        ...new Set(
            OrdersOfChanges.parse(data).map((change) => change.order_id),
        ),
    ];
}

export function findOrdersWithStoppedChange(
    scope: MedusaContainer,
    settled: Date,
): Promise<string[]> {
    return findOrdersOfChanges(scope, {
        ...STOPPED,
        created_at: { $lte: settled },
    });
}

export async function findOrdersWithOpenChange(
    scope: MedusaContainer,
    orderIds: string[],
): Promise<string[]> {
    const found = await Promise.all(
        [STOPPED, UNFINISHED_CREDIT].map((kind) =>
            findOrdersOfChanges(scope, { ...kind, order_id: orderIds }),
        ),
    );
    return found.flat();
}
