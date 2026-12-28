import { cleanPhone } from '@minomarkt/shared/phone';
import { Id } from '@minomarkt/shared/shapes/basics';
import { LONGEST_EMAIL, LONGEST_NAME } from '@minomarkt/shared/values/lengths';
import { z } from 'zod';

const DUTCH_POSTCODE = /^\d{4}[A-Z]{2}$/;

export const CorrectionWork = {
    Account: 'account',
    Address: 'address',
    Details: 'details',
    Email: 'email',
    Google: 'google',
    PasswordLink: 'password-link',
    ReleaseAddress: 'release-address',
    RemoveAddress: 'remove-address',
    SignOut: 'sign-out',
} as const;

export type CorrectionWork =
    (typeof CorrectionWork)[keyof typeof CorrectionWork];

const optional = z.string().trim().max(LONGEST_NAME);
const required = optional.min(1);

const CustomerAddressInput = z.strictObject({
    address_1: required,
    address_2: required,
    address_name: optional,
    city: required,
    company: optional,
    first_name: optional,
    is_default_shipping: z.boolean(),
    last_name: optional,
    phone: optional.refine(
        (phone) => phone === '' || cleanPhone(phone) !== null,
    ),
    postal_code: z
        .string()
        .transform((typed) => typed.replaceAll(/\s+/g, '').toUpperCase())
        .pipe(z.string().regex(DUTCH_POSTCODE)),
});

export type CustomerAddressInput = z.infer<typeof CustomerAddressInput>;

const Phone = optional.transform((typed, context) => {
    const phone = typed === '' ? '' : cleanPhone(typed);
    if (phone === null) {
        context.addIssue({ code: 'custom' });
        return z.NEVER;
    }
    return phone;
});

const Details = z.strictObject({
    firstName: required,
    lastName: optional,
    phone: Phone,
    seen: z.strictObject({
        firstName: z.string(),
        lastName: z.string(),
        phone: z.string(),
    }),
    work: z.literal(CorrectionWork.Details),
});

const Email = z.strictObject({
    email: z.string().trim().toLowerCase().max(LONGEST_EMAIL).pipe(z.email()),
    work: z.literal(CorrectionWork.Email),
});

const NewAccount = z.strictObject({
    work: z.literal(CorrectionWork.Account),
});

const Google = z.strictObject({
    withPasswordLink: z.boolean(),
    work: z.literal(CorrectionWork.Google),
});

export const Correction = z.discriminatedUnion('work', [
    Details,
    Email,
    NewAccount,
    Google,
    z
        .strictObject({
            address: CustomerAddressInput,
            addressId: Id.nullable(),
            seen: z.string().min(1).nullable(),
            work: z.literal(CorrectionWork.Address),
        })
        .refine(
            ({ addressId, seen }) => (addressId === null) === (seen === null),
            { path: ['seen'] },
        ),
    z.strictObject({
        addressId: Id,
        seen: z.string().min(1),
        work: z.literal(CorrectionWork.RemoveAddress),
    }),
    z.strictObject({ work: z.literal(CorrectionWork.PasswordLink) }),
    z.strictObject({ work: z.literal(CorrectionWork.ReleaseAddress) }),
    z.strictObject({ work: z.literal(CorrectionWork.SignOut) }),
]);

export type Correction = z.infer<typeof Correction>;
