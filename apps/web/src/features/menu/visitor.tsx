'use client';

import type { Id } from '@minomarkt/shared/shapes/basics';
import type { Term } from '@minomarkt/shared/shapes/choices';
import { TermKind } from '@minomarkt/shared/values/catalogue';
import {
    keepPreviousData,
    useQuery,
    useQueryClient,
} from '@tanstack/react-query';
import { useLocale } from 'next-intl';
import {
    createContext,
    type ReactNode,
    useContext,
    useLayoutEffect,
    useState,
    useSyncExternalStore,
} from 'react';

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

type KnownVisitor = Pick<
    Visitor,
    'allergens' | 'customerId' | 'mayOrder' | 'savedDishIds'
>;

const NOBODY = '';
const NOTHING: readonly never[] = [];

function visitorOf(known: KnownVisitor, reload: Visitor['reload']): Visitor {
    const avoidedIds = new Set(known.allergens.map(({ id }) => id));
    return {
        ...known,
        conflictsOf: ({ terms }) =>
            terms
                .filter(
                    ({ id, kind }) =>
                        kind === TermKind.Allergen && avoidedIds.has(id),
                )
                .map(({ name }) => name),
        isSignedIn: known.customerId !== null,
        reload,
    };
}

class VisitorSource {
    private readonly listeners = new Set<() => void>();

    private visitor: Visitor;

    public constructor(public readonly first: Visitor) {
        this.visitor = first;
    }

    public readonly read = (): Visitor => this.visitor;

    public readonly watch = (tell: () => void): (() => void) => {
        this.listeners.add(tell);
        return () => {
            this.listeners.delete(tell);
        };
    };

    public become(known: KnownVisitor): void {
        this.visitor = visitorOf(known, this.first.reload);
        for (const tell of this.listeners) {
            tell();
        }
    }
}

const VisitorContext = createContext<VisitorSource | null>(null);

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
    const client = useQueryClient();
    const { data: who } = useQuery(visitorQuery);
    const customerId = who?.customerId ?? null;
    const { data: avoided } = useQuery(
        ownAllergens(customerId ?? NOBODY, locale),
    );
    const { data: savedDishIds = NOTHING } = useQuery(
        savedDishes(customerId ?? NOBODY),
    );
    const allergens = avoided?.allergens ?? NOTHING;
    const mayOrder = useOrderingAnswer(isOrderingOn);

    const [source] = useState(
        () =>
            new VisitorSource(
                visitorOf(
                    {
                        allergens: NOTHING,
                        customerId: null,
                        mayOrder: isOrderingOn,
                        savedDishIds: NOTHING,
                    },
                    () =>
                        client.refetchQueries(
                            { queryKey: visitorQuery.queryKey },
                            { cancelRefetch: false },
                        ),
                ),
            ),
    );

    useSeenAgain(source.first.reload);

    useLayoutEffect(() => {
        source.become({ allergens, customerId, mayOrder, savedDishIds });
    }, [allergens, customerId, mayOrder, savedDishIds, source]);

    return <VisitorContext value={source}>{children}</VisitorContext>;
}

export function useVisitor(): Visitor {
    const source = useContext(VisitorContext);

    if (source === null) {
        throw new Error('useVisitor needs VisitorProvider around the page.');
    }

    return useSyncExternalStore(source.watch, source.read, () => source.first);
}
