import { randomUUID } from 'node:crypto';

import type { MedusaContainer } from '@medusajs/framework/types';
import { DetailFault, ProblemCode } from '@minomarkt/shared/problems';
import { Id } from '@minomarkt/shared/shapes/basics';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { pointsText } from '~/lib/count-text';
import { throwProblem } from '~/lib/problem';
import {
    askConfirmation,
    useConfirmation,
} from '~/modules/staff/access/confirm';
import { logFault, type StaffAct } from '~/modules/staff/access/log-fault';
import { actorOf } from '~/modules/staff/access/log';

import {
    claimOrder,
    type PointsOfClaim,
    readPointsOfClaim,
} from '../account/claim-orders.ts';
import { readContact } from '../account/contact.ts';
import { readCustomerOf } from '../orders/read-order-points.ts';
import { findKnown } from './find-own-order.ts';
import { type Confirmed, isConfirmed } from './staff-act.ts';

export const ClaimOrderInput = z.strictObject({
    order: z.string().trim().min(1).max(200),
});

export type ClaimOrderInput = z.infer<typeof ClaimOrderInput>;

const Prepared = z.object({ customerId: Id, orderId: Id });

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

async function ask(
    scope: MedusaContainer,
    { person }: StaffAct,
    customerId: string,
    { order }: ClaimOrderInput,
): Promise<never> {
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
    return askConfirmation(
        scope,
        person,
        StaffAction.CustomerClaim,
        { customerId, orderId },
        [
            `Bestelling #${record.visible_number} komt op het account van ${account.name || account.email} (${account.email}).`,
            claimText(points),
            'Controleer eerst of deze bestelling echt van deze klant is.',
        ],
        { subject: customerId },
    );
}

export async function startClaiming(
    scope: MedusaContainer,
    act: StaffAct,
    customerId: string,
    body: ClaimOrderInput | Confirmed,
): Promise<ClaimedOrder> {
    const { channel, person } = act;
    const action = StaffAction.CustomerClaim;
    const about = { action, subject: customerId };
    if (!isConfirmed(body)) {
        return logFault(scope, act, about, () =>
            ask(scope, act, customerId, body),
        );
    }
    const prepared = Prepared.parse(
        await useConfirmation(scope, person, body.confirmation, {
            action,
            channel,
        }),
    );
    return logFault(scope, act, about, async () => {
        if (prepared.customerId !== customerId) {
            return throwProblem(ProblemCode.NotFound, {});
        }
        const { result } = await claimOrder(scope).run({
            input: {
                actor: actorOf(person),
                channel,
                customerId,
                emailKey: null,
                key: `claim-orders:${randomUUID()}`,
                orderId: prepared.orderId,
            },
        });
        return { added: result.added ?? null, customerId };
    });
}
