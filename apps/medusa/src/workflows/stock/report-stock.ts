import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import { createStep, StepResponse } from '@medusajs/framework/workflows-sdk';
import type { Photo } from '@minomarkt/shared/shapes/catalogue';
import { AlertKind } from '@minomarkt/shared/values/message-kinds';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { readSettings } from '~/modules/system/settings/read';
import { readDishPhotos } from '~/workflows/messages/dish-photos';
import {
    type OrderAlert,
    sendAlerts,
    takeAlertsBack,
} from '~/workflows/orders/alerts';

import type { StockChange } from './stock-levels';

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

interface StockReport {
    readonly changes: readonly StockChange[];
    readonly orderId: string;
}

interface StockNotice {
    readonly change: StockChange;
    readonly orderId: string;
    readonly orderNumber: string;
    readonly photo: Photo | null;
}

function alertOf(
    kind: StockAlert,
    { change, orderId, orderNumber, photo }: StockNotice,
): OrderAlert {
    const subject = { event: orderId, id: change.variantId, type: 'variant' };
    const dish = {
        choices: [],
        id: change.dishId,
        name: change.name,
        photo,
        priceCents: null,
    };
    switch (kind) {
        case AlertKind.StockLow: {
            return { kind, subject, values: { dish, left: change.after } };
        }
        case AlertKind.StockOut: {
            return { kind, subject, values: { dish } };
        }
        case AlertKind.StockBelow: {
            return {
                kind,
                subject,
                values: {
                    dish,
                    number: orderNumber,
                    orderId,
                    short: Math.abs(change.after),
                },
            };
        }
    }
}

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

async function readAlerts(
    scope: MedusaContainer,
    { changes, orderId }: StockReport,
): Promise<OrderAlert[]> {
    if (changes.length === 0) {
        return [];
    }
    const { lowStockAt } = await readSettings(SettingGroup.Ordering);
    const alerts = mergeChanges(changes).flatMap((change) =>
        stockAlerts(change, lowStockAt).map((kind) => ({ change, kind })),
    );
    if (alerts.length === 0) {
        return [];
    }
    const [orderNumber, photos] = await Promise.all([
        readOrderNumber(scope, orderId),
        readDishPhotos(
            scope,
            alerts.map(({ change }) => change.dishId),
        ),
    ]);
    return alerts.map(({ change, kind }) =>
        alertOf(kind, {
            change,
            orderId,
            orderNumber,
            photo: photos.get(change.dishId) ?? null,
        }),
    );
}

export const reportStock = createStep(
    'report-stock',
    async (report: StockReport, step) => {
        const sent = await sendAlerts(
            step.container,
            await readAlerts(step.container, report),
            step,
        );
        return new StepResponse(
            sent.map(({ kind }) => kind),
            sent,
        );
    },
    async (sent, { container }) => {
        await takeAlertsBack(container, sent ?? []);
    },
);
