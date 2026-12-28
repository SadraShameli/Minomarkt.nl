import type { MedusaContainer } from '@medusajs/framework/types';
import { fromPerson } from '@minomarkt/emails/lib/dutch';
import { DetailFault, ProblemCode } from '@minomarkt/shared/problems';
import { Id } from '@minomarkt/shared/shapes/basics';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { pointsText } from '~/lib/count-text';
import { throwProblem } from '~/lib/problem';
import { askOrRun, type Confirmed } from '~/modules/staff/access/ask-or-run';
import { actorOf } from '~/modules/staff/access/log';
import type { StaffAct } from '~/modules/staff/access/log-fault';
import {
    claimOrder,
    type PointsOfClaim,
    readPointsOfClaim,
} from '~/workflows/account/claim-orders';
import { readContact } from '~/workflows/account/contact';
import { readCustomerOf } from '~/workflows/orders/read-order-points';

import { findKnown } from './find-own-order';

export const ClaimOrderInput = z.strictObject({
    order: z.string().trim().min(1).max(200),
});

export type ClaimOrderInput = z.infer<typeof ClaimOrderInput>;

export interface ClaimedOrder {
    readonly added: PointsOfClaim | null;
    readonly customerId: string;
}

function claimText({ pendingPoints, points }: PointsOfClaim): string {
    if (points === 0 && pendingPoints === 0) {
        return 'Er komen geen punten bij.';
    }
    return `Erbij: ${pointsText(points)}, en ${pointsText(pendingPoints)} in wacht.`;
}

async function planClaim(
    scope: MedusaContainer,
    customerId: string,
    { order }: ClaimOrderInput,
) {
    const [account, record] = await Promise.all([
        readContact(scope, customerId),
        findKnown(scope, order.replace(/^#/, '')),
    ]);
    if (record === null) {
        return throwProblem(ProblemCode.DetailsMissing, {
            fields: [{ fault: DetailFault.Invalid, field: 'order' }],
        });
    }
    const orderId = record.order_id;
    if ((await readCustomerOf(scope, orderId)) === customerId) {
        throwProblem(ProblemCode.AlreadyDone, {
            at: null,
            person: null,
            state: null,
        });
    }
    const points = await readPointsOfClaim(scope, {
        customerId,
        emailKey: null,
        orderId,
    });
    return {
        content: { customerId, orderId },
        lines: [
            `Bestelling #${record.visible_number} komt op het account van ${fromPerson(account.name || account.email)} (${account.email}).`,
            claimText(points),
            'Controleer eerst of deze bestelling echt van deze klant is.',
        ],
    };
}

export function startClaiming(
    scope: MedusaContainer,
    act: StaffAct,
    customerId: string,
    body: ClaimOrderInput | Confirmed,
): Promise<ClaimedOrder> {
    return askOrRun(scope, act, body, {
        action: StaffAction.CustomerClaim,
        ask: (asked) => planClaim(scope, customerId, asked),
        content: z.object({ customerId: z.literal(customerId), orderId: Id }),
        run: async ({ orderId }, key) => {
            const { result } = await claimOrder(scope).run({
                input: {
                    actor: actorOf(act.person),
                    channel: act.channel,
                    customerId,
                    emailKey: null,
                    key: `claim-orders:${key}`,
                    orderId,
                },
            });
            return { added: result.added ?? null, customerId };
        },
        subject: customerId,
    });
}
