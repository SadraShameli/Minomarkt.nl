import type { MedusaContainer } from '@medusajs/framework/types';
import { Channel } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';
import { defineCommand } from 'citty';
import { z } from 'zod';

import { ui } from '~/cli/ui';
import { change, CHANGE_ARGS } from '~/cli/work';
import {
    correctPointsNow,
    isReferenceBooked,
    planCorrection,
    PointsCorrection,
} from '~/workflows/customers/correct-points';
import { findAccountId } from '~/workflows/customers/read/find-account';

const LONGEST_REFERENCE = 100;
const ALREADY_BOOKED =
    'Deze referentie is al geboekt. Er wordt niets dubbel geboekt.';

const CorrectInput = z
    .object({
        customer: z.string().trim().min(1),
        points: z.coerce.number().pipe(PointsCorrection.shape.points),
        reason: PointsCorrection.shape.reason,
        reference: z.string().trim().min(1).max(LONGEST_REFERENCE).optional(),
    })
    .transform(({ customer, points, reason, reference }) => ({
        correction: PointsCorrection.parse({ points, reason }),
        customer,
        reference,
    }));

async function requireAccountId(
    scope: MedusaContainer,
    customer: string,
): Promise<string> {
    const customerId = await findAccountId(scope, customer);
    if (customerId === null) {
        throw new Error('Er is geen klantaccount met dit nummer of adres.');
    }
    return customerId;
}

export const command = defineCommand({
    args: {
        ...CHANGE_ARGS,
        customer: {
            description: 'Customer number or email address',
            required: true,
            type: 'string',
        },
        points: {
            description: 'Points to add, or to take away with --points=-50',
            required: true,
            type: 'string',
        },
        reason: {
            description: 'Why, for the log',
            required: true,
            type: 'string',
        },
        reference: {
            description: 'The same reference is never booked twice',
            type: 'string',
        },
    },
    meta: { description: 'Correct the points of a customer', name: 'correct' },
    run: ({ args }) =>
        change(args, {
            action: StaffAction.PointsCorrect,
            input: CorrectInput,
            preview: async (scope, { correction, customer, reference }) => {
                const customerId = await requireAccountId(scope, customer);
                if (
                    reference !== undefined &&
                    (await isReferenceBooked(scope, reference))
                ) {
                    ui.lines([ALREADY_BOOKED]);
                    return;
                }
                const { lines } = await planCorrection(
                    scope,
                    customerId,
                    correction,
                );
                ui.lines(lines);
            },
            run: async (
                { person, scope },
                { correction, customer, reference },
            ) => {
                const corrected = await correctPointsNow(
                    scope,
                    { channel: Channel.System, person },
                    await requireAccountId(scope, customer),
                    correction,
                    reference,
                );
                ui.lines([
                    corrected === null
                        ? ALREADY_BOOKED
                        : `Het saldo is aangepast. Het nieuwe saldo is ${corrected.balance} punten.`,
                ]);
            },
        }),
});
