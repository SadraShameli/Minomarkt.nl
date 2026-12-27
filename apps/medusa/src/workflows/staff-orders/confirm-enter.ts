import type { MedusaContainer } from '@medusajs/framework/types';
import { fromPerson, pickupText } from '@minomarkt/emails/lib/dutch';
import { amountText } from '@minomarkt/shared/amounts';
import { confirmationWay } from '@minomarkt/shared/confirmation-way';
import { ProblemCode } from '@minomarkt/shared/problems';
import {
    EnterOrderInput,
    type PlacedOrder,
} from '@minomarkt/shared/shapes/order';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import { PickupTimeState, WayToPay } from '@minomarkt/shared/values/order';
import {
    SettingGroup,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { readProblem, throwProblem } from '~/lib/problem';
import { askConfirmation } from '~/modules/staff/access/confirm';
import { actorOf } from '~/modules/staff/access/log';
import { readSettings } from '~/modules/system/settings/read';
import { readConfirmationWays } from '~/modules/system/settings/services-on';
import { findOrderOfCart } from '~/workflows/cart/read-cart';
import { readMessagesWay } from '~/workflows/messages/person-message';
import {
    requireMailOn,
    requireUsableEmail,
} from '~/workflows/messages/require-mail';
import {
    enterOrder,
    findEnteredCart,
    previewEnteredOrder,
} from '~/workflows/orders/enter-order';
import { readBody } from '~/workflows/settings/input';

import { type Asker, Confirmed, readConfirmed } from './confirmation';
import type { EnteredPreview } from './shapes';

const { shape } = EnterOrderInput;

export const AskedOrder = z.strictObject({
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

export type AskedOrder = z.infer<typeof AskedOrder>;

const OrderToPlace = AskedOrder.extend({
    expectedTotalCents: shape.expectedTotalCents,
    key: shape.key.default(() => crypto.randomUUID()),
});
type OrderToPlace = z.infer<typeof OrderToPlace>;

const AgreedOrder = OrderToPlace.extend({
    overTheLimit: shape.overTheLimit,
});
type AgreedOrder = z.infer<typeof AgreedOrder>;

export const EnterBody = z.union([Confirmed, OrderToPlace]);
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

async function requireLinkMail(
    scope: MedusaContainer,
    { contact, way }: Pick<OrderToPlace, 'contact' | 'way'>,
): Promise<void> {
    if (way === WayToPay.Online) {
        await requireUsableEmail(scope, contact.email);
        await requireMailOn(MessageKind.PaymentLink);
    }
}

async function isEntered(
    scope: MedusaContainer,
    key: string,
): Promise<boolean> {
    const cartId = await findEnteredCart(scope, key);
    return cartId !== null && (await findOrderOfCart(scope, cartId)) !== null;
}

async function askToPlace(
    scope: MedusaContainer,
    asker: Asker,
    asked: OrderToPlace,
): Promise<PlacedOrder> {
    const order: AgreedOrder = { ...asked, overTheLimit: false };
    if (await isEntered(scope, asked.key)) {
        return enterOrder(scope, inputOf(asker, order));
    }
    await requireLinkMail(scope, asked);
    const { amounts, pickupState } = await previewEnteredOrder(
        scope,
        inputOf(asker, { ...order, key: crypto.randomUUID() }),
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
        `Bestelling voor ${fromPerson(`${firstName} ${lastName}`.trim())} van ${amountText(newCents)}.`,
        `Afhalen op ${pickupText(asked.pickup)}.`,
        asked.way === WayToPay.Cash
            ? 'De klant betaalt bij het afhalen.'
            : 'De klant krijgt een betaallink per e-mail. Tot die betaald is, houden we de afhaaltijd even vast.',
        ...(pickupState === PickupTimeState.Full
            ? [
                  'Dit tijdstip is vol. Daarna vragen we nog of je toch wilt inplannen.',
              ]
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
): Promise<PlacedOrder> {
    return 'confirmation' in body
        ? placeAgreed(
              scope,
              asker,
              await readConfirmed(
                  scope,
                  asker,
                  StaffAction.OrderEnter,
                  body,
                  AgreedOrder,
              ),
          )
        : askToPlace(scope, asker, body);
}

export async function startEntryPreview(
    scope: MedusaContainer,
    asker: Asker,
    asked: AskedOrder,
): Promise<EnteredPreview> {
    await requireLinkMail(scope, asked);
    const { lines, ...preview } = await previewEnteredOrder(
        scope,
        inputOf(asker, {
            ...asked,
            expectedTotalCents: 0,
            key: crypto.randomUUID(),
            overTheLimit: false,
        }),
    );
    const [messagesBy, ways] = await Promise.all([
        readMessagesWay(scope, asked.contact),
        readConfirmationWays(),
    ]);
    return {
        ...preview,
        confirmedBy: confirmationWay(messagesBy, ways),
        lines: [...lines],
    };
}
