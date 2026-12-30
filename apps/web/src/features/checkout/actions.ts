'use server';

import { LinkParameter } from '@minomarkt/shared/link-parameters';
import { DetailFault, ProblemCode } from '@minomarkt/shared/problems';
import { TotalChange } from '@minomarkt/shared/shapes/amounts';
import { isProblem } from '@minomarkt/shared/shapes/answers';
import { ActionInput, Cents, Id } from '@minomarkt/shared/shapes/basics';
import { CartDetails, ChosenTime } from '@minomarkt/shared/shapes/cart-details';
import { PayMethod, WayToPay } from '@minomarkt/shared/values/order';
import { headers } from 'next/headers';
import * as z from 'zod';

import { environment } from '~/environment';
import type { CartAnswer } from '~/features/cart/cart-answer';
import { changeCart, refuseOther } from '~/features/cart/server/cart-calls';
import { readCartOfVisitor } from '~/features/cart/server/cart-cookie';
import { readOrderMeasuring, readOrderOrigin } from '~/features/measuring';
import { whereToPay } from '~/features/order/pay/pay-address';
import { readPassCode } from '~/features/pickup-status/pass-cookie';
import { forOwner } from '~/server/owner-of-page';
import { placeOrder, readSettings, setDetails } from '~/server/shop';

import type { OrderAnswer } from './place-order';

const SentOrder = ActionInput.extend({
    agreedChanges: z.array(TotalChange),
    cardToken: z.string().min(1).max(500).nullable(),
    expectedTotalCents: Cents,
    method: z.enum(PayMethod).nullable(),
    owner: Id.nullable(),
    pickup: ChosenTime,
    pickupConfirmed: z.boolean(),
    way: z.enum(WayToPay),
});
export type SentOrder = z.infer<typeof SentOrder>;

async function orderCart(
    order: Omit<SentOrder, 'owner'>,
): Promise<OrderAnswer> {
    const [visitor, settings, incoming, orderPass] = await Promise.all([
        readCartOfVisitor(),
        readSettings(),
        headers(),
        readPassCode(),
    ]);
    if (visitor === null) {
        return (
            (await refuseOther()) ?? {
                kept: null,
                problem: { code: ProblemCode.CartEmpty, values: {} },
            }
        );
    }
    const cookies = incoming.get('cookie') ?? '';
    const answer = await placeOrder(visitor.id, {
        ...order,
        measuring: readOrderMeasuring(
            cookies,
            isProblem(settings) ? '' : settings.google.measurementId,
        ),
        orderPass,
        origin: readOrderOrigin(cookies),
    });
    if (!isProblem(answer)) {
        const next = whereToPay(answer);
        if (next === answer.address) {
            return { next };
        }
        const { searchParams } = new URL(
            answer.address,
            environment.SITE_ADDRESS,
        );
        const key = searchParams.get(LinkParameter.Key);
        return { next, order: { number: answer.number, key } };
    }
    const { cart, ...problem } = answer;
    return {
        kept: cart && { cart, keptUntil: visitor.keptUntil },
        problem,
    };
}

export async function submitOrder(sent: SentOrder): Promise<OrderAnswer> {
    const input = SentOrder.safeParse(sent);
    if (!input.success) {
        return {
            kept: undefined,
            problem: {
                code: ProblemCode.DetailsMissing,
                values: {
                    fields: [{ fault: DetailFault.Invalid, field: 'order' }],
                },
            },
        };
    }
    const { owner, ...order } = input.data;
    return forOwner(owner, () => orderCart(order));
}

const SavedDetails = ActionInput.extend({
    details: CartDetails,
    owner: Id.nullable(),
});
type SavedDetails = z.infer<typeof SavedDetails>;

export async function saveDetails(sent: SavedDetails): Promise<CartAnswer> {
    const input = SavedDetails.safeParse(sent);
    if (!input.success) {
        return {
            kept: undefined,
            problem: {
                code: ProblemCode.DetailsMissing,
                values: {
                    fields: [{ fault: DetailFault.Invalid, field: 'details' }],
                },
            },
        };
    }
    const { details, key, owner } = input.data;
    return forOwner(owner, () =>
        changeCart({
            key,
            send: (cartId) => setDetails(cartId, { details, key }),
        }),
    );
}
