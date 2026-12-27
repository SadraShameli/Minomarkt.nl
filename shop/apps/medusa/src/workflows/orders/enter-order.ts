import type { MedusaContainer } from '@medusajs/framework/types';
import {
    ContainerRegistrationKeys,
    Modules,
} from '@medusajs/framework/utils';
import { momentOf } from '@minomarkt/shared/dates';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { Amounts } from '@minomarkt/shared/shapes/amounts';
import type { LineChoices } from '@minomarkt/shared/shapes/choices';
import type {
    EnterOrderInput,
    PlacedOrder,
} from '@minomarkt/shared/shapes/order';
import {
    OrderSource,
    PickupTimeState,
    WayToPay,
} from '@minomarkt/shared/values/order';
import { ActorKind, Role } from '@minomarkt/shared/values/people';
import {
    ActionResult,
    SettingGroup,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';

import { SmallLock, underSmallLock } from '~/lib/locks';
import { readProblem, throwProblem } from '~/lib/problem';
import { PICKUP_MODULE } from '~/modules/pickup/index';
import type { PickupService } from '~/modules/pickup/service';
import { TimeRule } from '~/modules/pickup/times';
import { writeLog, writeRefused } from '~/modules/staff/access/log';
import { readSettings } from '~/modules/system/settings/read';
import { addCoupon } from '../cart/add-coupon.ts';
import { addDish } from '../cart/add-dish.ts';
import { addPackage } from '../cart/add-package.ts';
import { againWhenShort } from '../cart/again-when-short.ts';
import { calculateCart } from '../cart/apply-amounts.ts';
import { makeCart } from '../cart/make-cart.ts';
import { readCart } from '../cart/read-cart.ts';
import { setDetails } from '../cart/set-details.ts';
import { setPoints } from '../cart/set-points.ts';
import { findOrderOfCart, readPreorderDay } from '../hooks/complete-cart.ts';
import { readAttempts } from '../payments/attempts.ts';
import { startPayment } from '../payments/start-payment.ts';
import { placeOrder } from '../place/place-order.ts';
import { removeCarts } from '../running/clean-up/carts.ts';
import { queuePaymentLink } from './queue-payment-link.ts';

const PAYMENT_CAN_FOLLOW: readonly (ProblemCode | undefined)[] = [
    ProblemCode.PaymentNotPossible,
    ProblemCode.PaymentUnanswered,
];

export type OrderToPreview = Omit<EnterOrderInput, 'expectedTotalCents'>;

export interface EnteredOrderPreview {
    readonly amounts: Amounts;
    readonly lines: readonly {
        readonly lineId: string;
        readonly name: string;
        readonly pieces: number;
        readonly choices: LineChoices;
    }[];
    readonly pickupState: PickupTimeState;
}

function requireOwner({ actor }: Pick<EnterOrderInput, 'actor'>): void {
    if (actor.kind !== ActorKind.Staff || actor.role !== Role.Owner) {
        throwProblem(ProblemCode.NotAllowed, {});
    }
}

async function makeCartFor(
    scope: MedusaContainer,
    { actor, channel, customerId, key }: OrderToPreview,
): Promise<string> {
    const { result } = await makeCart(scope).run({
        input: {
            actor:
                customerId === null
                    ? actor
                    : { kind: ActorKind.Customer, customerId },
            channel,
            key,
        },
    });
    return result.cartId;
}

async function fillCart(
    scope: MedusaContainer,
    cartId: string,
    input: OrderToPreview,
): Promise<void> {
    const { actor, channel, contact, couponCode, dishes, packages } = input;
    const change = (part: string) => ({
        actor,
        cartId,
        channel,
        key: `${input.key}:${part}`,
    });
    for (const [index, dish] of dishes.entries()) {
        await againWhenShort(() =>
            addDish(scope).run({
                input: { ...change(`dish-${index}`), ...dish },
            }),
        );
    }
    for (const [index, copy] of packages.entries()) {
        await againWhenShort(() =>
            addPackage(scope).run({
                input: { ...change(`package-${index}`), ...copy },
            }),
        );
    }
    await setDetails(scope).run({
        input: {
            ...change('details'),
            details: {
                ...contact,
                email: contact.email ?? '',
                method: input.method,
                note: input.note,
                pickup: input.pickup,
                way: input.way,
            },
        },
    });
    if (couponCode !== null) {
        await addCoupon(scope).run({
            input: { ...change('coupon'), code: couponCode },
        });
    }
    if (input.points > 0) {
        await setPoints(scope).run({
            input: { ...change('points'), points: input.points },
        });
    }
}

export async function previewEnteredOrder(
    scope: MedusaContainer,
    input: OrderToPreview,
): Promise<EnteredOrderPreview> {
    requireOwner(input);
    const cartId = await makeCartFor(scope, input);
    try {
        await fillCart(scope, cartId, input);
        const cart = await readCart(scope, cartId);
        const [{ amounts }, onlyDay, pickup, hours] = await Promise.all([
            calculateCart(scope, cart),
            readPreorderDay(scope, cart),
            readSettings(SettingGroup.Pickup),
            readSettings(SettingGroup.Hours),
        ]);
        const service = scope.resolve<PickupService>(PICKUP_MODULE);
        const pickupState = await service.readState({
            pickup,
            hours,
            wanted: {
                rule: TimeRule.Offered,
                chosen: input.pickup,
                onlyDay,
            },
            leaveOut: null,
        });
        if (pickupState === PickupTimeState.NotOffered) {
            const { day } = input.pickup;
            if (await service.isClosedOn(day, { hours })) {
                throwProblem(ProblemCode.DayClosed, { day });
            }
            throwProblem(ProblemCode.TimeNotOffered, input.pickup);
        }
        return {
            amounts,
            lines: cart.lines.map(({ choices, id, name, pieces }) => ({
                lineId: id,
                name,
                pieces,
                choices,
            })),
            pickupState,
        };
    } finally {
        await removeCarts(scope, [cartId]);
    }
}

export async function findEnteredCart(
    scope: MedusaContainer,
    key: string,
): Promise<string | null> {
    const { data } = await scope
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({
            entity: 'cart',
            fields: ['id'],
            filters: { metadata: { entered: key } },
            pagination: { take: 1 },
        });
    return data[0]?.id ?? null;
}

async function findOrMakeCart(
    scope: MedusaContainer,
    input: EnterOrderInput,
): Promise<string> {
    const known = await findEnteredCart(scope, input.key);
    if (known !== null) {
        return known;
    }
    const cartId = await makeCartFor(scope, input);
    await scope
        .resolve(Modules.CART)
        .updateCarts(cartId, { metadata: { entered: input.key } });
    return cartId;
}

async function placeEnteredCart(
    scope: MedusaContainer,
    input: EnterOrderInput,
): Promise<PlacedOrder & { readonly mustStartPayment: boolean }> {
    const cartId = await findOrMakeCart(scope, input);
    const hasOrder = async (): Promise<boolean> =>
        (await findOrderOfCart(scope, cartId)) !== null;
    try {
        if (!(await hasOrder())) {
            await fillCart(scope, cartId, input);
        }
        return await placeOrder(scope, {
            actor: input.actor,
            agreedChanges: [],
            cartId,
            channel: input.channel,
            expectedTotalCents: input.expectedTotalCents,
            key: input.key,
            measuring: null,
            method: input.method,
            orderPass: null,
            origin: { detail: '', source: OrderSource.Admin },
            overTheLimit: input.overTheLimit,
            pickup: input.pickup,
            pickupConfirmed: true,
            way: input.way,
        });
    } catch (error) {
        if (!(await hasOrder())) {
            await removeCarts(scope, [cartId]);
        }
        throw error;
    }
}

async function startByLink(
    scope: MedusaContainer,
    { actor, channel, key, method }: EnterOrderInput,
    orderId: string,
): Promise<string | null> {
    try {
        const { result } = await startPayment(scope).run({
            input: { actor, cardToken: null, channel, key, method, orderId },
        });
        return result.payAddress;
    } catch (error) {
        if (!PAYMENT_CAN_FOLLOW.includes(readProblem(error)?.code)) {
            throw error;
        }
        return null;
    }
}

async function enterOnce(
    scope: MedusaContainer,
    input: EnterOrderInput,
): Promise<PlacedOrder> {
    const { mustStartPayment, ...placed } = await placeEnteredCart(
        scope,
        input,
    );
    const { orderId } = placed;
    await writeLog(scope, {
        action: StaffAction.OrderEnter,
        channel: input.channel,
        details: {
            orderId,
            start: momentOf(
                input.pickup.day,
                input.pickup.start,
            ).toISOString(),
            totalCents: input.expectedTotalCents,
            way: input.way,
        },
        key: input.key,
        person: input.actor,
        result: ActionResult.Done,
        subject: orderId,
    });
    if (input.way === WayToPay.Cash) {
        return placed;
    }
    const payAddress = mustStartPayment
        ? await startByLink(scope, input, orderId)
        : placed.payAddress;
    const first = (await readAttempts(scope, orderId)).at(-1);
    if (first !== undefined) {
        await queuePaymentLink(scope).run({
            input: { attemptId: first.id, isChange: false, orderId },
        });
    }
    return { ...placed, payAddress };
}

export async function enterOrder(
    scope: MedusaContainer,
    input: EnterOrderInput,
): Promise<PlacedOrder> {
    try {
        requireOwner(input);
        return await underSmallLock(
            scope,
            SmallLock.enteredOrder(input.key),
            () => enterOnce(scope, input),
        );
    } catch (error) {
        const problem = readProblem(error);
        if (problem) {
            await writeRefused(scope, input.actor, {
                action: StaffAction.OrderEnter,
                channel: input.channel,
                details: { problem: problem.code },
                subject: null,
            });
        }
        throw error;
    }
}
