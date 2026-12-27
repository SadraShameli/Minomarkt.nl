import { cleanPhone } from '@minomarkt/shared/phone';
import {
    DetailFault,
    ProblemCode,
    type ShopProblem,
} from '@minomarkt/shared/problems';
import {
    LONGEST_EMAIL,
    LONGEST_NAME,
    LONGEST_NOTE,
} from '@minomarkt/shared/shapes/basics';
import { ChosenTime } from '@minomarkt/shared/shapes/pickup';
import * as z from 'zod';

import {
    CheckoutField,
    checkoutProblemTexts,
} from '~/components/problem-text/checkout';
import { GENERAL_FAULT } from '~/components/problem-text/general';

function textOf(problem: ShopProblem): string {
    return checkoutProblemTexts(problem)?.[0]?.text ?? GENERAL_FAULT;
}

function requiredText(field: CheckoutField): string {
    return textOf({
        code: ProblemCode.DetailsMissing,
        values: { fields: [{ fault: DetailFault.Required, field }] },
    });
}

function shortText(field: CheckoutField, maximum: number) {
    return z
        .string()
        .trim()
        .max(
            maximum,
            textOf({
                code: ProblemCode.DetailsMissing,
                values: {
                    fields: [{ fault: DetailFault.TooLong, field, maximum }],
                },
            }),
        );
}

export const EmailEntry = shortText(CheckoutField.Email, LONGEST_EMAIL).refine(
    (email) => email === '' || z.email().safeParse(email).success,
    textOf({ code: ProblemCode.InvalidEmail, values: {} }),
);

export const CheckoutEntry = z.object({
    email: EmailEntry,
    firstName: shortText(CheckoutField.FirstName, LONGEST_NAME).min(
        1,
        requiredText(CheckoutField.FirstName),
    ),
    lastName: shortText(CheckoutField.LastName, LONGEST_NAME),
    note: shortText(CheckoutField.Note, LONGEST_NOTE),
    phone: z
        .string()
        .trim()
        .refine(
            (phone) => cleanPhone(phone) !== null,
            textOf({ code: ProblemCode.InvalidPhone, values: {} }),
        ),
    pickup: ChosenTime.nullable().refine(
        (time) => time !== null,
        textOf({ code: ProblemCode.TimeMissing, values: {} }),
    ),
    pickupConfirmed: z
        .boolean()
        .refine(
            (isConfirmed) => isConfirmed,
            textOf({ code: ProblemCode.PickupNotConfirmed, values: {} }),
        ),
    reviewRefused: z.boolean(),
});
export type CheckoutEntry = z.input<typeof CheckoutEntry>;

export function fieldId(field: CheckoutField): string {
    return `afrekenen-${field}`;
}
