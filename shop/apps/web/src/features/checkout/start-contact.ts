import type { MedusaAddress } from '@minomarkt/shared/shapes/addresses';
import type { Id } from '@minomarkt/shared/shapes/basics';

export interface Collector {
    readonly firstName: string;
    readonly lastName: string;
    readonly phone: string;
}

export interface SavedAddress extends Collector {
    readonly id: Id;
    readonly isDefault: boolean;
    readonly lines: readonly string[];
    readonly title: string;
}

export const NOBODY: Collector = { firstName: '', lastName: '', phone: '' };

function joined(...parts: readonly (string | null)[]): string {
    return parts.filter(Boolean).join(' ').trim();
}

export function savedAddressesOf(
    addresses: readonly MedusaAddress[],
): SavedAddress[] {
    return addresses
        .map((address) => ({
            firstName: address.first_name ?? '',
            id: address.id,
            isDefault: address.is_default_shipping,
            lastName: address.last_name ?? '',
            lines: [
                joined(address.address_1, address.address_2),
                joined(address.postal_code, address.city),
            ].filter((line) => line !== ''),
            phone: address.phone ?? '',
            title:
                address.address_name ||
                joined(address.first_name, address.last_name),
        }))
        .toSorted(
            (one, other) => Number(other.isDefault) - Number(one.isDefault),
        );
}

export function isSameCollector(one: Collector, other: Collector): boolean {
    return (
        one.firstName.trim() === other.firstName.trim() &&
        one.lastName.trim() === other.lastName.trim() &&
        one.phone.trim() === other.phone.trim()
    );
}

function isComplete({ firstName, phone }: Collector): boolean {
    return firstName !== '' && phone !== '';
}

export function startCollector(
    typed: Collector,
    account: Collector | null,
    addresses: readonly SavedAddress[],
): Collector {
    if (!isSameCollector(typed, NOBODY)) {
        return typed;
    }
    const known = [
        account,
        addresses.find(({ isDefault }) => isDefault) ?? null,
    ].find((one) => one !== null && isComplete(one));
    const { firstName, lastName, phone } = known ?? account ?? NOBODY;
    return { firstName, lastName, phone };
}
