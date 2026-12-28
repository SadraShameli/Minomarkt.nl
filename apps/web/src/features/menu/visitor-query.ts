import type { Id } from '@minomarkt/shared/shapes/basics';
import type { OwnAllergens } from '@minomarkt/shared/shapes/own-dishes';
import type { Locale } from '@minomarkt/shared/values/locale';
import {
    type QueryClient,
    type QueryKey,
    queryOptions,
    skipToken,
} from '@tanstack/react-query';

import { documentLocale } from '~/lib/i18n/document-locale';
import { KeyOwner, queryKeys } from '~/lib/query/query-keys';
import { signedInMark } from '~/lib/signed-in-marker';

interface Who {
    readonly customerId: Id | null;
}

const GUEST: Who = { customerId: null };

function forgetOthers(client: QueryClient, customerId: Id | null): void {
    client.removeQueries({
        predicate: ({ queryKey: [owner, person] }) =>
            owner === KeyOwner.Person && person !== customerId,
    });
}

function changesOf(client: QueryClient, queryKey: QueryKey): number {
    return client.getQueryState(queryKey)?.dataUpdateCount ?? 0;
}

function isChanging(client: QueryClient, mutationKey: QueryKey): boolean {
    return client.isMutating({ mutationKey }) > 0;
}

async function askWho(client: QueryClient, signal: AbortSignal): Promise<Who> {
    const mark = signedInMark();
    if (mark === null) {
        forgetOthers(client, null);
        return GUEST;
    }
    const known = client.getQueryData(visitorQuery.queryKey)?.customerId ?? '';
    const lists = [
        queryKeys.savedDishes(known),
        queryKeys.allergens(known, documentLocale()),
    ] as const;
    const before = lists.map((key) =>
        isChanging(client, key) ? null : changesOf(client, key),
    );
    const { askVisitor } = await import('./ask-visitor');
    const { allergens, customerId, savedDishIds } = await askVisitor(signal);
    if (signedInMark() !== mark) {
        return askWho(client, signal);
    }
    forgetOthers(client, customerId);
    if (customerId !== null) {
        const answers = [
            [queryKeys.savedDishes(customerId), savedDishIds],
            [queryKeys.allergens(customerId, documentLocale()), allergens],
        ] as const;
        for (const [place, [key, answer]] of answers.entries()) {
            const isUntouched =
                customerId !== known ||
                before[place] === changesOf(client, key);
            if (answer !== null && isUntouched && !isChanging(client, key)) {
                client.setQueryData(key, answer);
            }
        }
    }
    return { customerId };
}

export const visitorQuery = queryOptions<Who>({
    queryFn: ({ client, signal }) => askWho(client, signal),
    queryKey: queryKeys.visitor,
    refetchOnWindowFocus: false,
    staleTime: 0,
});

export function savedDishes(customerId: Id) {
    return queryOptions<readonly Id[]>({
        queryFn: skipToken,
        queryKey: queryKeys.savedDishes(customerId),
        staleTime: Infinity,
    });
}

export function ownAllergens(customerId: Id, locale: Locale) {
    return queryOptions<OwnAllergens>({
        queryFn: skipToken,
        queryKey: queryKeys.allergens(customerId, locale),
        staleTime: Infinity,
    });
}
