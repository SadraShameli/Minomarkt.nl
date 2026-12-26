import { randomUUID } from 'node:crypto';

import type { MedusaContainer } from '@medusajs/framework/types';
import { pickupText } from '@minomarkt/emails/lib/dutch';
import { amountText } from '@minomarkt/shared/amounts';
import { ProblemCode } from '@minomarkt/shared/problems';
import {
    EnterOrderInput,
    type PlacedOrder,
} from '@minomarkt/shared/shapes/order';
import { PickupTimeState, WayToPay } from '@minomarkt/shared/values/order';
import {
    SettingGroup,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { readProblem, throwProblem } from '../../lib/problem.ts';
import { askConfirmation } from '../../modules/staff/access/confirm.ts';
import { actorOf } from '../../modules/staff/access/log.ts';
import { readSettings } from '../../modules/system/settings/read.ts';
import {
    type EnteredOrderPreview,
    enterOrder,
    previewEnteredOrder,
} from '../orders/enter-order.ts';
import { readBody } from '../settings/input.ts';
import {
    type Asker,
    Confirmed,
    readConfirmed,
    requireEmail,
} from './confirmation.ts';
import { EntryWork } from './shapes.ts';

const { shape } = EnterOrderInput;

const AskedOrder = z.strictObject({
    contact: shape.contact,
    couponCode: shape.couponCode.default(null),
    customerId: shape.customerId.default(null),
    dishes: shape.dishes.default([]),
    method: shape.method.default(null),
    note: shape.note.default(''),
    packages: shape.packages.default([]),
    pickup: shape.pickup,
    points: shape.points.default(0),
    way: shape.way,
});

const OrderToPlace = AskedOrder.extend({
    expectedTotalCents: shape.expectedTotalCents,
});
type OrderToPlace = z.infer<typeof OrderToPlace>;

const AgreedOrder = OrderToPlace.extend({
    key: shape.key,
    overTheLimit: shape.overTheLimit,
});
type AgreedOrder = z.infer<typeof AgreedOrder>;

export const EnterBody = z.union([
    Confirmed,
    z.discriminatedUnion('work', [
        AskedOrder.extend({ work: z.literal(EntryWork.Preview) }),
        OrderToPlace.extend({ work: z.literal(EntryWork.Place) }),
    ]),
]);
export type EnterBody = z.infer<typeof EnterBody>;

function inputOf(
    { channel, person }: Asker,
    order: AgreedOrder,
): EnterOrderInput {
    return readBody(EnterOrderInput, {
        ...order,
        actor: actorOf(person),
        channel,
    });
}

function ask(
    scope: MedusaContainer,
    { person }: Asker,
    order: AgreedOrder,
    lines: readonly string[],
): Promise<never> {
    return askConfirmation(
        scope,
        person,
        StaffAction.OrderEnter,
        { ...order },
        lines,
        { subject: null },
    );
}

async function fullLine(): Promise<string> {
    const { ordersPerSlot } = await readSettings(SettingGroup.Pickup);
    return ordersPerSlot === 1
        ? 'De enige plaats op dit tijdstip is bezet. Toch inplannen?'
        : `Alle ${ordersPerSlot} plaatsen op dit tijdstip zijn bezet. Toch inplannen?`;
}

function requireLinkAddress({
    contact,
    way,
}: Pick<OrderToPlace, 'contact' | 'way'>): void {
    if (way === WayToPay.Online) {
        requireEmail(contact.email);
    }
}

async function askToPlace(
    scope: MedusaContainer,
    asker: Asker,
    asked: OrderToPlace,
): Promise<never> {
    requireLinkAddress(asked);
    const order: AgreedOrder = {
        ...asked,
        key: randomUUID(),
        overTheLimit: false,
    };
    const { amounts, pickupState } = await previewEnteredOrder(
        scope,
        inputOf(asker, order),
    );
    const newCents = amounts.total.netCents;
    if (newCents !== asked.expectedTotalCents) {
        throwProblem(ProblemCode.TotalChanged, {
            changes: [],
            newCents,
            oldCents: asked.expectedTotalCents,
        });
    }
    const { firstName, lastName } = asked.contact;
    return ask(scope, asker, order, [
        `Bestelling voor ${`${firstName} ${lastName}`.trim()} van ${amountText(newCents)}.`,
        `Afhalen op ${pickupText(asked.pickup)}.`,
        asked.way === WayToPay.Cash
            ? 'De klant betaalt bij het afhalen.'
            : 'De klant krijgt een betaallink per e-mail. Tot die betaald is, houden we de afhaaltijd even vast.',
        ...(pickupState === PickupTimeState.Full
            ? ['Dit tijdstip is vol. Daarna vragen we nog of je toch wilt inplannen.']
            : []),
    ]);
}

async function placeAgreed(
    scope: MedusaContainer,
    asker: Asker,
    order: AgreedOrder,
): Promise<PlacedOrder> {
    try {
        return await enterOrder(scope, inputOf(asker, order));
    } catch (error) {
        if (
            readProblem(error)?.code !== ProblemCode.TimeFull ||
            order.overTheLimit
        ) {
            throw error;
        }
        return ask(scope, asker, { ...order, overTheLimit: true }, [
            await fullLine(),
        ]);
    }
}

export async function startEntering(
    scope: MedusaContainer,
    asker: Asker,
    body: EnterBody,
): Promise<EnteredOrderPreview | PlacedOrder> {
    if ('confirmation' in body) {
        return placeAgreed(
            scope,
            asker,
            await readConfirmed(
                scope,
                asker,
                StaffAction.OrderEnter,
                body,
                AgreedOrder,
            ),
        );
    }
    if (body.work === EntryWork.Place) {
        const { work: _work, ...asked } = body;
        return askToPlace(scope, asker, asked);
    }
    const { work: _work, ...asked } = body;
    requireLinkAddress(asked);
    return previewEnteredOrder(
        scope,
        inputOf(asker, {
            ...asked,
            expectedTotalCents: 0,
            key: randomUUID(),
            overTheLimit: false,
        }),
    );
}
