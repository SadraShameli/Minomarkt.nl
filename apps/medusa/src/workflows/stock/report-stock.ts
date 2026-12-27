import type {
    MedusaContainer,
    WorkflowTransaction,
} from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import {
    createStep,
    createWorkflow,
    StepResponse,
    transform,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import type { Photo } from '@minomarkt/shared/shapes/catalogue';
import { AlertKind } from '@minomarkt/shared/values/message-kinds';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { readSettings } from '~/modules/system/settings/read';

import { readDishPhotos } from '../messages/dish-photos.ts';
import { raiseAlert } from '../messages/raise-alert.ts';
import type { StockChange } from './stock-levels.ts';

const NumberedOrders = z.array(
    z.object({
        custom_display_id: z.string().nullish(),
        display_id: z.union([z.number(), z.string()]).nullish(),
    }),
);

type StockAlert =
    | typeof AlertKind.StockLow
    | typeof AlertKind.StockOut
    | typeof AlertKind.StockBelow;

export interface StockReport {
    readonly changes: readonly StockChange[];
    readonly orderId: string;
}

interface StockNotice {
    readonly change: StockChange;
    readonly orderId: string;
    readonly orderNumber: string;
    readonly photo: Photo | null;
}

interface SentAlert {
    readonly kind: StockAlert;
    readonly transaction: WorkflowTransaction;
}

function valuesOf(
    kind: StockAlert,
    { change, orderId, orderNumber, photo }: StockNotice,
): object {
    const dish = {
        choices: [],
        id: change.dishId,
        name: change.name,
        photo,
        priceCents: null,
    };
    switch (kind) {
        case AlertKind.StockLow: {
            return { dish, left: change.after };
        }
        case AlertKind.StockOut: {
            return { dish };
        }
        case AlertKind.StockBelow: {
            return {
                dish,
                number: orderNumber,
                orderId,
                short: Math.abs(change.after),
            };
        }
    }
}

function alertWorkflow(kind: StockAlert) {
    return createWorkflow(
        `raise-${kind.replaceAll('_', '-')}`,
        (notice: WorkflowData<StockNotice>) => {
            const subject = transform(
                { notice },
                ({ notice: { change, orderId } }) => ({
                    event: orderId,
                    id: change.variantId,
                    type: 'variant',
                }),
            );
            const values = transform({ notice }, (given) =>
                valuesOf(kind, given.notice),
            );
            raiseAlert(kind, subject, values);
            return new WorkflowResponse(subject);
        },
    );
}

const ALERT_WORKFLOWS = {
    [AlertKind.StockLow]: alertWorkflow(AlertKind.StockLow),
    [AlertKind.StockOut]: alertWorkflow(AlertKind.StockOut),
    [AlertKind.StockBelow]: alertWorkflow(AlertKind.StockBelow),
} as const satisfies Readonly<Record<StockAlert, unknown>>;

export function stockAlerts(
    { after, before, lowAt }: Pick<StockChange, 'after' | 'before' | 'lowAt'>,
    shopLowAt: number,
): StockAlert[] {
    if (after >= before) {
        return [];
    }
    const limit = lowAt ?? shopLowAt;
    const alerts: StockAlert[] = [];
    if (after > 0 && after <= limit && before > limit) {
        alerts.push(AlertKind.StockLow);
    }
    if (after <= 0 && before > 0) {
        alerts.push(AlertKind.StockOut);
    }
    if (after < 0) {
        alerts.push(AlertKind.StockBelow);
    }
    return alerts;
}

export function mergeChanges(changes: readonly StockChange[]): StockChange[] {
    const merged = new Map<string, StockChange>();
    for (const change of changes) {
        const other = merged.get(change.variantId) ?? change;
        merged.set(change.variantId, {
            ...change,
            after: Math.min(change.after, other.after),
            before: Math.max(change.before, other.before),
        });
    }
    return [...merged.values()];
}

async function readOrderNumber(
    scope: MedusaContainer,
    orderId: string,
): Promise<string> {
    const { data } = await scope.resolve(ContainerRegistrationKeys.QUERY).graph(
        {
            entity: 'order',
            fields: ['custom_display_id', 'display_id'],
            filters: { id: orderId },
        },
        { throwIfKeyNotFound: true },
    );
    const [order] = NumberedOrders.parse(data);
    return String(order?.custom_display_id ?? order?.display_id);
}

async function takeAlertsBack(
    scope: MedusaContainer,
    sent: readonly SentAlert[],
): Promise<void> {
    for (const { kind, transaction } of sent.toReversed()) {
        await ALERT_WORKFLOWS[kind](scope).cancel({ transaction });
    }
}

export const reportStock = createStep(
    'report-stock',
    async (
        { changes, orderId }: StockReport,
        { container, context, idempotencyKey },
    ) => {
        if (changes.length === 0) {
            return new StepResponse<StockAlert[], SentAlert[]>([], []);
        }
        const { lowStockAt } = await readSettings(SettingGroup.Ordering);
        const alerts = mergeChanges(changes).flatMap((change) =>
            stockAlerts(change, lowStockAt).map((kind) => ({ change, kind })),
        );
        if (alerts.length === 0) {
            return new StepResponse<StockAlert[], SentAlert[]>([], []);
        }
        const [orderNumber, photos] = await Promise.all([
            readOrderNumber(container, orderId),
            readDishPhotos(
                container,
                alerts.map(({ change }) => change.dishId),
            ),
        ]);
        const sent: SentAlert[] = [];
        try {
            for (const { change, kind } of alerts) {
                const { transaction } = await ALERT_WORKFLOWS[kind](
                    container,
                ).run({
                    context: {
                        ...context,
                        parentStepIdempotencyKey: idempotencyKey,
                        preventReleaseEvents: true,
                        transactionId: [
                            idempotencyKey,
                            kind,
                            change.variantId,
                        ].join(':'),
                    },
                    input: {
                        change,
                        orderId,
                        orderNumber,
                        photo: photos.get(change.dishId) ?? null,
                    },
                });
                sent.push({ kind, transaction });
            }
        } catch (error) {
            await takeAlertsBack(container, sent);
            throw error;
        }
        return new StepResponse(
            sent.map(({ kind }) => kind),
            sent,
        );
    },
    async (sent, { container }) => {
        await takeAlertsBack(container, sent ?? []);
    },
);
