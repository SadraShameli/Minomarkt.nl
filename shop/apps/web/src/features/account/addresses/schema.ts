import { cleanPhone } from '@minomarkt/shared/phone';
import type { MedusaAddress } from '@minomarkt/shared/shapes/addresses';
import { LONGEST_NAME } from '@minomarkt/shared/shapes/basics';
import * as z from 'zod';

export const ADDRESS_LABELS = {
    address_1: 'Straat',
    address_2: 'Nummer en toevoeging',
    address_name: 'Label (bijv. Thuis, Werk)',
    city: 'Plaats',
    company: 'Bedrijf',
    first_name: 'Voornaam',
    last_name: 'Achternaam',
    phone: 'Telefoon',
    postal_code: 'Postcode',
} as const;

export type AddressText = keyof typeof ADDRESS_LABELS;

export type FaultTexts = Partial<Readonly<Record<AddressText, string>>>;

const DUTCH_POSTCODE = /^\d{4}[A-Z]{2}$/;
const SPACES = /\s+/g;

const TOO_LONG = `Gebruik maximaal ${LONGEST_NAME} tekens.`;
const WRONG_POSTCODE = 'Vul een postcode in zoals 1234 AB.';
const WRONG_PHONE = 'Vul een geldig telefoonnummer in.';

function missing(name: AddressText): string {
    return `${ADDRESS_LABELS[name]} is een verplicht veld.`;
}

export function optional() {
    return z.string().trim().max(LONGEST_NAME, TOO_LONG);
}

function required(name: AddressText) {
    return z
        .string()
        .trim()
        .min(1, missing(name))
        .max(LONGEST_NAME, TOO_LONG);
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

export const PhoneOrNothing = optional().refine(
    (phone) => phone === '' || cleanPhone(phone) !== null,
    WRONG_PHONE,
);

export const PostcodeOrNothing = z
    .string()
    .transform(cleanPostcode)
    .pipe(
        z
            .string()
            .refine(
                (postcode) => postcode === '' || isPostcode(postcode),
                WRONG_POSTCODE,
            ),
    );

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

export const CheckedAddress = z.object({
    address_1: required('address_1'),
    address_2: required('address_2'),
    address_name: optional(),
    city: required('city'),
    company: optional(),
    first_name: optional(),
    is_default_shipping: z.boolean(),
    last_name: optional(),
    phone: PhoneOrNothing,
    postal_code: z
        .string()
        .transform(cleanPostcode)
        .pipe(
            z
                .string()
                .min(1, missing('postal_code'))
                .regex(DUTCH_POSTCODE, WRONG_POSTCODE),
        ),
});

function isAddressText(name: unknown): name is AddressText {
    return typeof name === 'string' && name in ADDRESS_LABELS;
}

export const ADDRESS_TEXTS: readonly AddressText[] =
    Object.keys(ADDRESS_LABELS).filter(isAddressText);

export function faultTextsOf(error: z.ZodError): FaultTexts {
    const texts: Partial<Record<AddressText, string>> = {};
    for (const { message, path } of error.issues) {
        const [name] = path;
        if (isAddressText(name)) {
            texts[name] ??= message;
        }
    }
    return texts;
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
