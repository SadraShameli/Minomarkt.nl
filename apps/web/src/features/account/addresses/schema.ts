import { cleanPhone } from '@minomarkt/shared/phone';
import type { MedusaAddress } from '@minomarkt/shared/shapes/addresses';
import { LONGEST_NAME } from '@minomarkt/shared/shapes/basics';
import * as z from 'zod';

import type { AccountTexts } from '~/features/account/account-texts';
import type { SignInTexts } from '~/features/account/sign-in/schema';

export const ADDRESS_TEXTS = [
    'address_1',
    'address_2',
    'address_name',
    'city',
    'company',
    'first_name',
    'last_name',
    'phone',
    'postal_code',
] as const;

export type AddressText = (typeof ADDRESS_TEXTS)[number];

export interface AddressTexts {
    readonly account: AccountTexts;
    readonly signIn: SignInTexts;
}

const DUTCH_POSTCODE = /^\d{4}[A-Z]{2}$/;
const SPACES = /\s+/g;

export function optional({ signIn }: Pick<AddressTexts, 'signIn'>) {
    return z
        .string()
        .trim()
        .max(LONGEST_NAME, signIn('errors.tooLong', { maximum: LONGEST_NAME }));
}

function missing({ account, signIn }: AddressTexts, name: AddressText): string {
    return signIn('errors.required', {
        field: account(`addresses.labels.${name}`),
    });
}

function required(texts: AddressTexts, name: AddressText) {
    return z
        .string()
        .trim()
        .min(1, missing(texts, name))
        .max(
            LONGEST_NAME,
            texts.signIn('errors.tooLong', { maximum: LONGEST_NAME }),
        );
}

export function cleanPostcode(typed: string): string {
    return typed.replaceAll(SPACES, '').toUpperCase();
}

export function isPostcode(typed: string): boolean {
    return DUTCH_POSTCODE.test(cleanPostcode(typed));
}

export function shownPostcode(stored: string): string {
    const postcode = cleanPostcode(stored);
    return DUTCH_POSTCODE.test(postcode)
        ? `${postcode.slice(0, 4)} ${postcode.slice(4)}`
        : stored;
}

export function phoneOrNothing(texts: AddressTexts) {
    return optional(texts).refine(
        (phone) => phone === '' || cleanPhone(phone) !== null,
        texts.account('addresses.errors.phone'),
    );
}

export function postcodeOrNothing({ account }: Pick<AddressTexts, 'account'>) {
    return z
        .string()
        .transform(cleanPostcode)
        .pipe(
            z
                .string()
                .refine(
                    (postcode) => postcode === '' || isPostcode(postcode),
                    account('addresses.errors.postcode'),
                ),
        );
}

export const AddressEntry = z.object({
    address_1: z.string(),
    address_2: z.string(),
    address_name: z.string(),
    city: z.string(),
    company: z.string(),
    first_name: z.string(),
    is_default_shipping: z.boolean(),
    last_name: z.string(),
    phone: z.string(),
    postal_code: z.string(),
});
export type AddressEntry = z.infer<typeof AddressEntry>;

export function checkedAddress(texts: AddressTexts) {
    return z.object({
        address_1: required(texts, 'address_1'),
        address_2: required(texts, 'address_2'),
        address_name: optional(texts),
        city: required(texts, 'city'),
        company: optional(texts),
        first_name: optional(texts),
        is_default_shipping: z.boolean(),
        last_name: optional(texts),
        phone: phoneOrNothing(texts),
        postal_code: z
            .string()
            .transform(cleanPostcode)
            .pipe(
                z
                    .string()
                    .min(1, missing(texts, 'postal_code'))
                    .regex(
                        DUTCH_POSTCODE,
                        texts.account('addresses.errors.postcode'),
                    ),
            ),
    });
}

export function entryOf(address: MedusaAddress | null): AddressEntry {
    return {
        address_1: address?.address_1 ?? '',
        address_2: address?.address_2 ?? '',
        address_name: address?.address_name ?? '',
        city: address?.city ?? '',
        company: address?.company ?? '',
        first_name: address?.first_name ?? '',
        is_default_shipping: address?.is_default_shipping ?? false,
        last_name: address?.last_name ?? '',
        phone: address?.phone ?? '',
        postal_code: shownPostcode(address?.postal_code ?? ''),
    };
}

const STREET_WITH_NUMBER =
    /^(.*[^\s,])[\s,]+(\d{1,5}(?:\s*[-/]\s*\d+)?\s*[a-z]{0,4})$/i;
const NUMBER_WITH_ADDITION = /^(\d{1,5})[\s/-]*(.*)$/;
const FILLED_IN_BY_BROWSER = 'insertReplacementText';

interface StreetAndNumber {
    readonly number: string;
    readonly street: string;
}

interface NumberParts {
    readonly addition: string;
    readonly number: string;
}

export function isTyped(event: Event): boolean {
    return (
        event instanceof InputEvent &&
        event.inputType !== '' &&
        event.inputType !== FILLED_IN_BY_BROWSER
    );
}

export function splitStreet({
    number,
    street,
}: StreetAndNumber): StreetAndNumber | null {
    const [, name, found] = STREET_WITH_NUMBER.exec(street.trim()) ?? [];
    const known = number.trim();
    return name === undefined ||
        found === undefined ||
        (known !== '' && known !== found)
        ? null
        : { number: found, street: name };
}

export function splitNumber(typed: string): NumberParts | null {
    const [, number, addition = ''] =
        NUMBER_WITH_ADDITION.exec(typed.trim()) ?? [];
    return number === undefined ? null : { addition, number };
}
