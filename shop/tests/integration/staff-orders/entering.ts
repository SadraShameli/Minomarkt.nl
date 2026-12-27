import type { MedusaContainer } from '@medusajs/framework/types';
import { WayToPay } from '@minomarkt/shared/values/order';

import {
    AskedOrder,
    EnterBody,
    startEntering,
    startEntryPreview,
} from '../../../apps/medusa/src/workflows/staff-orders/confirm-enter.ts';
import { problemOf } from '../money/invented-order.ts';
import { nextTime } from '../money/ordering.ts';
import { askerOf, codeOf, type InventedPerson } from './asker.ts';

export const PIET = {
    email: null,
    firstName: 'Piet',
    lastName: 'Verzonnen',
    phone: '0612345678',
};

export function soup(dishId: string, pieces = 2) {
    return { choices: [], dishId, pieces };
}

export function entering(scope: MedusaContainer, owner: InventedPerson) {
    const send = (body: unknown) =>
        startEntering(scope, askerOf(owner), EnterBody.parse(body));

    const look = (body: unknown) =>
        startEntryPreview(scope, askerOf(owner), AskedOrder.parse(body));

    const wanted = (changes: Record<string, unknown> = {}) => ({
        contact: PIET,
        pickup: nextTime(),
        way: WayToPay.Cash,
        ...changes,
    });

    async function previewed(order: ReturnType<typeof wanted>) {
        const preview = await look(order);
        return {
            body: {
                ...order,
                expectedTotalCents: preview.amounts.total.netCents,
            },
            preview,
        };
    }

    async function confirmed(code: unknown): Promise<string> {
        const { orderId } = await send(code);
        return orderId;
    }

    async function enter(changes: Record<string, unknown>): Promise<string> {
        const { body } = await previewed(wanted(changes));
        return confirmed(codeOf(await problemOf(send(body))));
    }

    return { confirmed, enter, look, previewed, send, wanted };
}

export type Entering = ReturnType<typeof entering>;
