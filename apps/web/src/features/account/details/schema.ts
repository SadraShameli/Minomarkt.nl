import { isolated } from '@minomarkt/shared/isolated';
import type { Account } from '@minomarkt/shared/shapes/account';
import type { MedusaAddress } from '@minomarkt/shared/shapes/addresses';
import { LONGEST_NAME } from '@minomarkt/shared/values/lengths';
import type { Locale } from '@minomarkt/shared/values/locale';
import * as z from 'zod/mini';

import type { PassedMessage } from '~/components/messages/passed-message';
import { wholeEmailWord } from '~/components/page/title-measure';
import type { AccountTexts } from '~/features/account/account-texts';
import {
    AddressEntry,
    type AddressText,
    type AddressTexts,
    entryOf,
    optional,
    phoneOrNothing,
    postcodeOrNothing,
} from '~/features/account/addresses/schema';
import { newPasswordEntry } from '~/features/account/password/schema';
import {
    emailField,
    type SignInTexts,
    type SignInWords,
} from '~/features/account/sign-in/schema';
import type { IsPhone } from '~/lib/phone-check';

export const ADDRESS_NAMES = [
    'phone',
    'company',
    'postal_code',
    'address_2',
    'address_1',
    'city',
] as const satisfies readonly AddressText[];

function requiredName(
    { account, signIn }: AddressTexts,
    name: 'displayName' | 'firstName' | 'lastName',
) {
    return z.string().check(
        z.trim(),
        z.minLength(
            1,
            signIn('errors.required', {
                field: account(`details.names.${name}`),
            }),
        ),
        z.maxLength(
            LONGEST_NAME,
            signIn('errors.tooLong', { maximum: LONGEST_NAME }),
        ),
    );
}

export const DetailsEntry = z.extend(AddressEntry, {
    currentPassword: z.string(),
    displayName: z.string(),
    email: z.string(),
    firstName: z.string(),
    lastName: z.string(),
});
export type DetailsEntry = z.infer<typeof DetailsEntry>;

export const DetailsDraft = z.exactPartial(DetailsEntry);

export function isSameEmail(one: string, other: string): boolean {
    return one.trim().toLowerCase() === other.trim().toLowerCase();
}

export function checkedDetails(
    texts: AddressTexts & SignInTexts,
    { email: stored, hasPassword }: Pick<Account, 'email' | 'hasPassword'>,
    isPhone: IsPhone,
) {
    return z
        .extend(DetailsEntry, {
            address_1: optional(texts),
            address_2: optional(texts),
            city: optional(texts),
            company: optional(texts),
            displayName: requiredName(texts, 'displayName'),
            email: emailField(texts),
            firstName: requiredName(texts, 'firstName'),
            lastName: requiredName(texts, 'lastName'),
            phone: phoneOrNothing(texts, isPhone),
            postal_code: postcodeOrNothing(texts),
        })
        .check(
            z.refine(
                ({ currentPassword, email }) =>
                    !hasPassword ||
                    currentPassword !== '' ||
                    isSameEmail(email, stored),
                {
                    error: texts.account('details.passwordForEmail'),
                    path: ['currentPassword'],
                    when: ({ value }) => DetailsEntry.safeParse(value).success,
                },
            ),
        );
}

export function detailsOf(
    account: Account,
    address: MedusaAddress | null,
): DetailsEntry {
    return {
        ...entryOf(address),
        currentPassword: '',
        displayName: account.displayName,
        email: account.email,
        firstName: account.firstName,
        lastName: account.lastName,
    };
}

export function passwordChange(t: SignInWords) {
    return z.intersection(
        newPasswordEntry(t),
        z.object({
            currentPassword: z
                .string()
                .check(z.minLength(1, t('errors.currentPassword'))),
        }),
    );
}
export type PasswordChange = z.infer<ReturnType<typeof passwordChange>>;

export function savedMessage(
    t: AccountTexts,
    newEmail: string | null,
    locale: Locale,
): PassedMessage {
    return newEmail === null
        ? { kind: 'success', text: t('details.saved') }
        : {
              kind: 'info',
              text: wholeEmailWord(
                  t('details.savedConfirmEmail', {
                      email: isolated(newEmail, locale),
                  }),
              ),
          };
}
