import type { Account } from '@minomarkt/shared/shapes/account';
import type { MedusaAddress } from '@minomarkt/shared/shapes/addresses';
import { LONGEST_NAME } from '@minomarkt/shared/shapes/basics';
import * as z from 'zod';

import type { PassedMessage } from '~/components/messages/passed-message';
import { wholeEmailWord } from '~/components/page/title-measure';
import {
    AddressEntry,
    type AddressText,
    entryOf,
    optional,
    PhoneOrNothing,
    PostcodeOrNothing,
} from '~/features/account/addresses/schema';
import { NewPasswordEntry } from '~/features/account/password/schema';
import { EmailField } from '~/features/account/sign-in/schema';

export const PASSWORD_FOR_EMAIL =
    'Vul je huidige wachtwoord in om je e-mailadres te wijzigen.';

export const ADDRESS_NAMES = [
    'phone',
    'company',
    'postal_code',
    'address_2',
    'address_1',
    'city',
] as const satisfies readonly AddressText[];

export const NAME_LABELS = {
    displayName: 'Weergavenaam',
    firstName: 'Voornaam',
    lastName: 'Achternaam',
} as const;

function requiredName(name: keyof typeof NAME_LABELS) {
    return z
        .string()
        .trim()
        .min(1, `${NAME_LABELS[name]} is een verplicht veld.`)
        .max(LONGEST_NAME, `Gebruik maximaal ${LONGEST_NAME} tekens.`);
}

export const DetailsEntry = AddressEntry.extend({
    currentPassword: z.string(),
    displayName: z.string(),
    email: z.string(),
    firstName: z.string(),
    lastName: z.string(),
});
export type DetailsEntry = z.infer<typeof DetailsEntry>;

export const DetailsDraft = DetailsEntry.partial();

export function isSameEmail(one: string, other: string): boolean {
    return one.trim().toLowerCase() === other.trim().toLowerCase();
}

export function checkedDetails({
    email: stored,
    hasPassword,
}: Pick<Account, 'email' | 'hasPassword'>) {
    return DetailsEntry.extend({
        address_1: optional(),
        address_2: optional(),
        city: optional(),
        company: optional(),
        displayName: requiredName('displayName'),
        email: EmailField,
        firstName: requiredName('firstName'),
        lastName: requiredName('lastName'),
        phone: PhoneOrNothing,
        postal_code: PostcodeOrNothing,
    }).refine(
        ({ currentPassword, email }) =>
            !hasPassword ||
            currentPassword !== '' ||
            isSameEmail(email, stored),
        {
            error: PASSWORD_FOR_EMAIL,
            path: ['currentPassword'],
            when: ({ value }) => DetailsEntry.safeParse(value).success,
        },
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

export const PasswordChange = z.intersection(
    NewPasswordEntry,
    z.object({
        currentPassword: z.string().min(1, 'Vul je huidige wachtwoord in.'),
    }),
);
export type PasswordChange = z.infer<typeof PasswordChange>;

export function savedMessage(newEmail: string | null): PassedMessage {
    return newEmail === null
        ? { kind: 'success', text: 'Je gegevens zijn opgeslagen.' }
        : {
              kind: 'info',
              text: `Je gegevens zijn opgeslagen. Klik op de link in de ${wholeEmailWord('e-mail')} aan ${newEmail} om je nieuwe ${wholeEmailWord('e-mailadres')} te bevestigen. Tot die tijd blijft je oude adres gelden.`,
          };
}

export const GOOGLE_DISCONNECTED = 'Google-account ontkoppeld.';
