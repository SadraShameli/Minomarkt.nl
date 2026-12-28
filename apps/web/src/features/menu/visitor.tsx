'use client';

import type { Id } from '@minomarkt/shared/shapes/basics';
import type { Term } from '@minomarkt/shared/shapes/choices';
import { TermKind } from '@minomarkt/shared/values/catalogue';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useLocale } from 'next-intl';
import { createContext, type ReactNode, useContext } from 'react';

import { usePathname } from '~/lib/i18n/navigation';
import { queryKeys } from '~/lib/query/query-keys';
import { useSeenAgain } from '~/lib/use-seen-again';

import type { ShownDish } from './shown-dish';
import { ownAllergens, savedDishes, visitorQuery } from './visitor-query';

export interface Visitor {
    readonly allergens: readonly Term[];
    readonly conflictsOf: (dish: Pick<ShownDish, 'terms'>) => string[];
    readonly customerId: Id | null;
    readonly isSignedIn: boolean;
    readonly mayOrder: boolean;
    readonly reload: () => Promise<void>;
    readonly savedDishIds: readonly Id[];
}

const NOBODY = '';
const NOTHING: readonly never[] = [];

const VisitorContext = createContext<Visitor | null>(null);

function useOrderingAnswer(isOrderingOn: boolean): boolean {
    const page = usePathname();
    const { data } = useQuery({
        enabled: !isOrderingOn,
        placeholderData: keepPreviousData,
        queryFn: async ({ signal }) => {
            const { askOrdering } = await import('./ask-visitor');
            return askOrdering(signal);
        },
        queryKey: queryKeys.mayOrder(page),
        staleTime: 0,
    });

    return isOrderingOn || data?.isAllowed === true;
}

export function VisitorProvider({
    children,
    isOrderingOn,
}: {
    readonly children: ReactNode;
    readonly isOrderingOn: boolean;
}) {
    const locale = useLocale();
    const { data: who, refetch } = useQuery(visitorQuery);
    const customerId = who?.customerId ?? null;
    const { data: avoided } = useQuery(
        ownAllergens(customerId ?? NOBODY, locale),
    );
    const { data: savedDishIds = NOTHING } = useQuery(
        savedDishes(customerId ?? NOBODY),
    );
    const allergens = avoided?.allergens ?? NOTHING;
    const mayOrder = useOrderingAnswer(isOrderingOn);

    async function reload(): Promise<void> {
        await refetch({ cancelRefetch: false });
    }

    useSeenAgain(reload);

    function conflictsOf({ terms }: Pick<ShownDish, 'terms'>): string[] {
        const avoidedIds = new Set(allergens.map(({ id }) => id));
        return terms
            .filter(
                ({ id, kind }) =>
                    kind === TermKind.Allergen && avoidedIds.has(id),
            )
            .map(({ name }) => name);
    }

    return (
        <VisitorContext
            value={{
                allergens,
                conflictsOf,
                customerId,
                isSignedIn: customerId !== null,
                mayOrder,
                reload,
                savedDishIds,
            }}
        >
            {children}
        </VisitorContext>
    );
}

export function useVisitor(): Visitor {
    const visitor = useContext(VisitorContext);

    if (visitor === null) {
        throw new Error('useVisitor needs VisitorProvider around the page.');
    }

    return visitor;
}
