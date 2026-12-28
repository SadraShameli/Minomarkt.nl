import type { Id } from '@minomarkt/shared/shapes/basics';
import type { Locale } from '@minomarkt/shared/values/locale';
import { queryOptions } from '@tanstack/react-query';

import { queryKeys } from '~/lib/query/query-keys';

import type { AskedList } from './list/use-own-list';

export function ownAccount(owner: Id) {
    return queryOptions({
        queryFn: async (asking) => {
            const { askAccount } = await import('./ask-account');
            return askAccount(owner, asking);
        },
        queryKey: queryKeys.account(owner),
    });
}

export function ownAddresses(owner: Id) {
    return queryOptions({
        queryFn: async (asking) => {
            const { askAddresses } = await import('./ask-account');
            return askAddresses(owner, asking);
        },
        queryKey: queryKeys.addresses(owner),
    });
}

export function ownOrders({ locale, owner, question }: AskedList) {
    return queryOptions({
        queryFn: async (asking) => {
            const { askOrders } = await import('./orders/ask-orders');
            return askOrders(owner, question, asking);
        },
        queryKey: queryKeys.orderList(owner, locale, question),
    });
}

export function ownPoints({ locale, owner, question }: AskedList) {
    return queryOptions({
        queryFn: async (asking) => {
            const { askPoints } = await import('./points/ask-points');
            return askPoints(owner, question, asking);
        },
        queryKey: queryKeys.points(owner, locale, question),
    });
}

export function ownSavedList({ locale, owner, question }: AskedList) {
    return queryOptions({
        queryFn: async (asking) => {
            const { askSavedList } = await import('./saved/ask-saved-list');
            return askSavedList(owner, question, asking);
        },
        queryKey: queryKeys.savedList(owner, locale, question),
    });
}

export function ownOverview(owner: Id, locale: Locale) {
    return queryOptions({
        queryFn: async (asking) => {
            const { askOverview } = await import('./overview/ask-overview');
            return askOverview(owner, asking);
        },
        queryKey: queryKeys.accountOverview(owner, locale),
    });
}
