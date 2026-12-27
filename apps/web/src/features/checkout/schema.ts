import { DetailFault, ProblemCode } from '@minomarkt/shared/problems';
import { ChosenTime } from '@minomarkt/shared/shapes/cart-details';
import type { ShopProblem } from '@minomarkt/shared/shapes/problem';
import {
    LONGEST_EMAIL,
    LONGEST_NAME,
    LONGEST_NOTE,
} from '@minomarkt/shared/values/lengths';
import * as z from 'zod/mini';

import {
    CheckoutField,
    checkoutProblemTexts,
} from '~/components/problem-text/checkout';
import type { ShopWords } from '~/components/problem-text/shop-words';
import type { IsPhone } from '~/lib/phone-check';

export function checkoutEntry(words: ShopWords, isPhone: IsPhone) {
    const textOf = (problem: ShopProblem): string =>
        checkoutProblemTexts(problem, words)?.[0]?.text ??
        words.faults('general');

    const requiredText = (field: CheckoutField): string =>
        textOf({
            code: ProblemCode.DetailsMissing,
            values: { fields: [{ fault: DetailFault.Required, field }] },
        });

    const shortText = (field: CheckoutField, maximum: number) =>
        z.string().check(
            z.trim(),
            z.maxLength(
                maximum,
                textOf({
                    code: ProblemCode.DetailsMissing,
                    values: {
                        fields: [
                            { fault: DetailFault.TooLong, field, maximum },
                        ],
                    },
                }),
            ),
        );

    return z.object({
        email: shortText(CheckoutField.Email, LONGEST_EMAIL).check(
            z.refine(
                (email) => email === '' || z.email().safeParse(email).success,
                textOf({ code: ProblemCode.InvalidEmail, values: {} }),
            ),
        ),
        firstName: shortText(CheckoutField.FirstName, LONGEST_NAME).check(
            z.minLength(1, requiredText(CheckoutField.FirstName)),
        ),
        lastName: shortText(CheckoutField.LastName, LONGEST_NAME),
        note: shortText(CheckoutField.Note, LONGEST_NOTE),
        phone: z.string().check(
            z.trim(),
            z.refine(
                (phone) => phone !== '' && isPhone(phone),
                textOf({ code: ProblemCode.InvalidPhone, values: {} }),
            ),
        ),
        pickup: z
            .nullable(ChosenTime)
            .check(
                z.refine(
                    (time) => time !== null,
                    textOf({ code: ProblemCode.TimeMissing, values: {} }),
                ),
            ),
        pickupConfirmed: z.boolean().check(
            z.refine(
                (isConfirmed) => isConfirmed,
                textOf({
                    code: ProblemCode.PickupNotConfirmed,
                    values: {},
                }),
            ),
        ),
    });
}
export type CheckoutEntry = z.input<ReturnType<typeof checkoutEntry>>;

export function fieldId(field: CheckoutField): string {
    return `afrekenen-${field}`;
}
