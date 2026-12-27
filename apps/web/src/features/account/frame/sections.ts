import { AccountPlace } from '@minomarkt/shared/shapes/sign-in';

import { folders, routes } from '~/lib/routes';

export const AccountSection = {
    Addresses: 'addresses',
    Details: 'details',
    Order: 'order',
    Orders: 'orders',
    Overview: 'overview',
    Points: 'points',
    Preferences: 'preferences',
    Saved: 'saved',
} as const;

export type AccountSection =
    (typeof AccountSection)[keyof typeof AccountSection];

export const RETURN_PARAMETER = 'mino_return';

const ADDRESSES: Readonly<Record<AccountSection, string>> = {
    [AccountSection.Addresses]: routes.account.addresses,
    [AccountSection.Details]: routes.account.details,
    [AccountSection.Order]: `${folders.order}/`,
    [AccountSection.Orders]: routes.account.orders,
    [AccountSection.Overview]: routes.account.index,
    [AccountSection.Points]: routes.account.points,
    [AccountSection.Preferences]: routes.account.preferences,
    [AccountSection.Saved]: routes.account.saved,
};

const PARENTS: Readonly<Partial<Record<AccountSection, AccountSection>>> = {
    [AccountSection.Addresses]: AccountSection.Details,
    [AccountSection.Order]: AccountSection.Orders,
    [AccountSection.Preferences]: AccountSection.Details,
};

export function currentMark(
    link: AccountSection,
    page: AccountSection,
): 'page' | 'true' | undefined {
    if (link === page) {
        return 'page';
    }
    return PARENTS[page] === link ? 'true' : undefined;
}

export function accountAddress(
    section: AccountSection,
    returnTo: AccountPlace = AccountPlace.Dashboard,
): string {
    const address = ADDRESSES[section];
    return returnTo === AccountPlace.Dashboard
        ? address
        : `${address}?${new URLSearchParams({ [RETURN_PARAMETER]: returnTo })}`;
}

const RETURN_ADDRESSES: Readonly<Record<AccountPlace, string>> = {
    [AccountPlace.Addresses]: ADDRESSES[AccountSection.Addresses],
    [AccountPlace.Checkout]: routes.checkout.index,
    [AccountPlace.Dashboard]: ADDRESSES[AccountSection.Overview],
    [AccountPlace.Details]: ADDRESSES[AccountSection.Details],
    [AccountPlace.Preferences]: ADDRESSES[AccountSection.Preferences],
};

export function returnAddress(place: AccountPlace): string {
    return RETURN_ADDRESSES[place];
}

export function askedPlace(value: unknown): AccountPlace {
    return (
        Object.values(AccountPlace).find((place) => place === value) ??
        AccountPlace.Dashboard
    );
}

export function orderAddress(number: string): string {
    return routes.account.order(number);
}
