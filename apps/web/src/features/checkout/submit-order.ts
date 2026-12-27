'use server';

import { DetailFault, ProblemCode } from '@minomarkt/shared/problems';
import { TotalChange } from '@minomarkt/shared/shapes/amounts';
import { ActionInput, isProblem } from '@minomarkt/shared/shapes/answers';
import { Cents } from '@minomarkt/shared/shapes/basics';
import { ChosenTime } from '@minomarkt/shared/shapes/pickup';
import { PayMethod, WayToPay } from '@minomarkt/shared/values/order';
import { headers } from 'next/headers';
import * as z from 'zod';

import { readCartOfVisitor } from '~/features/cart/server/cart-cookie';
import { readOrderMeasuring, readOrderOrigin } from '~/features/measuring';
import { whereToPay } from '~/features/order/pay/pay-address';
import {
    forgetPassCode,
    readPassCode,
} from '~/features/pickup-status/pass-cookie';
import { placeOrder, readSettings } from '~/server/shop';

import type { OrderAnswer } from './place-order';

const SentOrder = ActionInput.extend({
    agreedChanges: z.array(TotalChange),
    cardToken: z.string().min(1).max(500).nullable(),
    expectedTotalCents: Cents,
    method: z.enum(PayMethod).nullable(),
    pickup: ChosenTime,
    pickupConfirmed: z.boolean(),
    way: z.enum(WayToPay),
});
export type SentOrder = z.infer<typeof SentOrder>;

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
    const [visitor, settings, incoming, orderPass] = await Promise.all([
        readCartOfVisitor(),
        readSettings(),
        headers(),
        readPassCode(),
    ]);
    if (visitor === null) {
        return {
            kept: null,
            problem: { code: ProblemCode.CartEmpty, values: {} },
        };
    }
    const cookies = incoming.get('cookie') ?? '';
    const answer = await placeOrder(visitor.id, {
        ...input.data,
        measuring: readOrderMeasuring(
            cookies,
            isProblem(settings) ? '' : settings.google.measurementId,
        ),
        orderPass,
        origin: readOrderOrigin(cookies),
    });
    if (!isProblem(answer)) {
        await forgetPassCode();
        return { next: whereToPay(answer) };
    }
    const { cart, ...problem } = answer;
    return {
        kept: cart && { cart, keptUntil: visitor.keptUntil },
        problem,
    };
}
