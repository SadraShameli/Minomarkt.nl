import { cleanPhone } from '@minomarkt/shared/phone';
import { DetailFault, ProblemCode } from '@minomarkt/shared/problems';
import { ChosenTime } from '@minomarkt/shared/shapes/pickup';
import type { ShopProblem } from '@minomarkt/shared/shapes/problem';
import {
    LONGEST_EMAIL,
    LONGEST_NAME,
    LONGEST_NOTE,
} from '@minomarkt/shared/values/lengths';
import * as z from 'zod';

import {
    CheckoutField,
    checkoutProblemTexts,
} from '~/components/problem-text/checkout';
import type { ShopWords } from '~/components/problem-text/shop-words';

export function checkoutEntry(words: ShopWords) {
    const textOf = (problem: ShopProblem): string =>
        checkoutProblemTexts(problem, words)?.[0]?.text ??
        words.faults('general');

    const requiredText = (field: CheckoutField): string =>
        textOf({
            code: ProblemCode.DetailsMissing,
            values: { fields: [{ fault: DetailFault.Required, field }] },
        });

    const shortText = (field: CheckoutField, maximum: number) =>
        z
            .string()
            .trim()
            .max(
                maximum,
                textOf({
                    code: ProblemCode.DetailsMissing,
                    values: {
                        fields: [
                            { fault: DetailFault.TooLong, field, maximum },
                        ],
                    },
                }),
            );

    return z.object({
        email: shortText(CheckoutField.Email, LONGEST_EMAIL).refine(
            (email) => email === '' || z.email().safeParse(email).success,
            textOf({ code: ProblemCode.InvalidEmail, values: {} }),
        ),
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
    });
}
export type CheckoutEntry = z.input<ReturnType<typeof checkoutEntry>>;

export function fieldId(field: CheckoutField): string {
    return `afrekenen-${field}`;
}
