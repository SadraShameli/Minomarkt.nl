import { randomUUID } from 'node:crypto';

import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { LONGEST_SHORT_REASON, Moment } from '@minomarkt/shared/shapes/basics';
import { Channel } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';
import * as z from 'zod';

import {
    askConfirmation,
    useConfirmation,
} from '../../../../modules/staff/access/confirm.ts';
import { actorOf } from '../../../../modules/staff/access/log.ts';
import { requireStaff } from '../../../../modules/staff/access/require-staff.ts';
import {
    startOrdering,
    stopOrdering,
} from '../../../../workflows/orders/switch-ordering.ts';
import { readBody } from '../../../../workflows/settings/input.ts';

const Wanted = z.discriminatedUnion('on', [
    z.strictObject({ on: z.literal(true) }),
    z.strictObject({
        on: z.literal(false),
        reason: z.string().trim().max(LONGEST_SHORT_REASON).default(''),
        reopensAt: Moment.nullable().default(null),
    }),
]);

const Confirmed = z.strictObject({ confirmation: z.string().min(1).max(200) });

const LINES = {
    off: [
        'Niemand kan dan nog online bestellen, ook niet wie al aan het afrekenen is.',
        'Bestellingen die er al zijn blijven staan en kunnen nog worden betaald.',
    ],
    on: ['Iedereen kan dan weer online bestellen.'],
} as const;

export async function POST(
    { auth_context: auth, body, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<{ readonly version: string }>,
): Promise<void> {
    const action = StaffAction.OrderingSwitch;
    const channel = Channel.Dashboard;
    const person = await requireStaff(scope, auth, action);
    const confirmed = Confirmed.safeParse(body);
    if (!confirmed.success) {
        const wanted = readBody(Wanted, body);
        await askConfirmation(
            scope,
            person,
            action,
            wanted,
            wanted.on ? LINES.on : LINES.off,
            { subject: null },
        );
        return;
    }
    const wanted = Wanted.parse(
        await useConfirmation(scope, person, confirmed.data.confirmation, {
            action,
            channel,
        }),
    );
    const act = { actor: actorOf(person), channel, key: randomUUID() };
    const { result } = wanted.on
        ? await startOrdering(scope).run({ input: act })
        : await stopOrdering(scope).run({
              input: {
                  ...act,
                  reason: wanted.reason,
                  reopensAt: wanted.reopensAt,
              },
          });
    response.json(result);
}
