import type { Id } from '@minomarkt/shared/shapes/basics';

export const PAGE_PERSON = 'x-page-person';
export const ORDER_KEY = 'x-order-key';

export function pageOf(owner: Id | null): Readonly<Record<string, string>> {
    return owner === null ? {} : { [PAGE_PERSON]: owner };
}
