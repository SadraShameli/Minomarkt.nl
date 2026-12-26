import { cleanPhone } from '@minomarkt/shared/phone';
import type {
    AddressInput,
    MedusaAddress,
} from '@minomarkt/shared/shapes/addresses';
import { Id, LONGEST_NAME } from '@minomarkt/shared/shapes/basics';
import * as z from 'zod';

const DUTCH_POSTCODE = /^(\d{4})\s*([a-z]{2})$/i;

export const AddressLabel = {
    city: 'Plaats',
    company: 'Bedrijf',
    firstName: 'Voornaam',
    isDefault: 'Gebruik als standaardadres',
    label: 'Label (bijv. Thuis, Werk)',
    lastName: 'Achternaam',
    number: 'Nummer en toevoeging',
    phone: 'Telefoon',
    postcode: 'Postcode',
    street: 'Straat',
} as const;

export function postcodeText(postcode: string): string {
    const [, digits, letters] = DUTCH_POSTCODE.exec(postcode.trim()) ?? [];
    return digits === undefined || letters === undefined
        ? postcode.trim()
        : `${digits} ${letters.toUpperCase()}`;
}

export function isPostcode(postcode: string): boolean {
    return DUTCH_POSTCODE.test(postcode.trim());
}

const text = z.string().trim().max(LONGEST_NAME, {
    error: `Gebruik maximaal ${LONGEST_NAME} tekens.`,
});

function neededText(label: string) {
    return text.min(1, {
        abort: true,
        error: `${label} is een verplicht veld.`,
    });
}

export const PhoneField = text.refine(
    (phone) => phone === '' || cleanPhone(phone) !== null,
    { error: 'Vul een geldig telefoonnummer in.' },
);

export const PostcodeField = neededText(AddressLabel.postcode).refine(
    isPostcode,
    { error: 'Vul een postcode in zoals 1234 AB.' },
);

export const PlaceEntry = z.object({
    city: neededText(AddressLabel.city),
    company: text,
    number: neededText(AddressLabel.number),
    phone: PhoneField,
    postcode: PostcodeField,
    street: neededText(AddressLabel.street),
});
export type PlaceEntry = z.infer<typeof PlaceEntry>;

export const AddressEntry = PlaceEntry.extend({
    firstName: text,
    isDefault: z.boolean(),
    label: text,
    lastName: text,
});
export type AddressEntry = z.infer<typeof AddressEntry>;

export const EMPTY_ADDRESS: AddressEntry = {
    city: '',
    company: '',
    firstName: '',
    isDefault: false,
    label: '',
    lastName: '',
    number: '',
    phone: '',
    postcode: '',
    street: '',
};

export function entryOfAddress(address: MedusaAddress): AddressEntry {
    return {
        city: address.city ?? '',
        company: address.company ?? '',
        firstName: address.first_name ?? '',
        isDefault: address.is_default_shipping,
        label: address.address_name ?? '',
        lastName: address.last_name ?? '',
        number: address.address_2 ?? '',
        phone: address.phone ?? '',
        postcode: postcodeText(address.postal_code ?? ''),
        street: address.address_1 ?? '',
    };
}

interface OwnNames {
    readonly firstName: string;
    readonly lastName: string;
}

export function addressOfEntry(
    entry: AddressEntry,
    own: OwnNames,
): AddressInput {
    return {
        address_1: entry.street,
        address_2: entry.number,
        address_name: entry.label,
        city: entry.city,
        company: entry.company,
        country_code: 'nl',
        first_name: entry.firstName || own.firstName,
        is_default_shipping: entry.isDefault,
        last_name: entry.lastName || own.lastName,
        phone: entry.phone,
        postal_code: postcodeText(entry.postcode).replace(' ', ''),
    };
}

export const SaveAddressForm = z.object({
    addressId: Id.nullable(),
    customerId: Id,
    entry: AddressEntry,
});
export type SaveAddressForm = z.infer<typeof SaveAddressForm>;

export const OneAddress = z.object({ addressId: Id, customerId: Id });
export type OneAddress = z.infer<typeof OneAddress>;
