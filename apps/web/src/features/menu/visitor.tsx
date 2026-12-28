'use client';

import type { Id } from '@minomarkt/shared/shapes/basics';
import type { Term } from '@minomarkt/shared/shapes/choices';
import { TermKind } from '@minomarkt/shared/values/catalogue';
import {
    createContext,
    type ReactNode,
    useContext,
    useEffect,
    useEffectEvent,
    useRef,
    useState,
} from 'react';

import { readCookie } from '~/features/consent/choice';
import { usePathname } from '~/lib/i18n/navigation';
import { SIGNED_IN_MARKER } from '~/lib/signed-in-marker';
import { useSeenAgain } from '~/lib/use-seen-again';

import { readVisitorLists } from './actions';
import type { ShownDish } from './shown-dish';

interface KnownVisitor {
    readonly allergens: readonly Term[];
    readonly customerId: Id | null;
    readonly savedDishIds: readonly Id[];
}

export interface Visitor extends KnownVisitor {
    readonly conflictsOf: (dish: Pick<ShownDish, 'terms'>) => string[];
    readonly isSignedIn: boolean;
    readonly keepAllergens: (allergens: readonly Term[]) => void;
    readonly keepSavedDishes: (dishIds: readonly Id[]) => void;
    readonly mayOrder: boolean;
    readonly reload: () => Promise<void>;
}

interface VisitorProviderProps {
    readonly children: ReactNode;
    readonly isOrderingOn: boolean;
    readonly readOrdering?: (() => Promise<boolean>) | undefined;
}

type KnownChange = (before: KnownVisitor) => KnownVisitor;

const unchanged: KnownChange = (before) => before;

const GUEST: KnownVisitor = {
    allergens: [],
    customerId: null,
    savedDishIds: [],
};

function isMarkedSignedIn(): boolean {
    return readCookie(document.cookie, SIGNED_IN_MARKER) !== null;
}

const VisitorContext = createContext<Visitor | null>(null);

function useOrderingAnswer(
    isOrderingOn: boolean,
    readOrdering: VisitorProviderProps['readOrdering'],
): boolean {
    const page = usePathname();
    const [isAllowed, setIsAllowed] = useState(false);
    const ask = useEffectEvent(async (): Promise<boolean> => {
        try {
            return (await readOrdering?.()) ?? false;
        } catch (error) {
            reportError(error);
            return false;
        }
    });

    useEffect(() => {
        if (isOrderingOn) {
            return undefined;
        }
        let isLeft = false;
        void ask().then((answer) => {
            if (!isLeft) {
                setIsAllowed(answer);
            }
        });
        return () => {
            isLeft = true;
        };
    }, [isOrderingOn, page]);

    return isOrderingOn || isAllowed;
}

export function VisitorProvider({
    children,
    isOrderingOn,
    readOrdering,
}: VisitorProviderProps) {
    const [known, setKnown] = useState(GUEST);
    const lastReading = useRef(0);
    const allergenChanges = useRef(0);
    const savedChanges = useRef(0);
    const mayOrder = useOrderingAnswer(isOrderingOn, readOrdering);

    async function readChange(): Promise<KnownChange> {
        lastReading.current += 1;
        if (!isMarkedSignedIn()) {
            return () => GUEST;
        }
        const reading = lastReading.current;
        const allergensBefore = allergenChanges.current;
        const savedBefore = savedChanges.current;
        try {
            const lists = await readVisitorLists();
            if (reading !== lastReading.current) {
                return unchanged;
            }
            const hasNewAllergens = allergensBefore !== allergenChanges.current;
            const hasNewSaved = savedBefore !== savedChanges.current;
            return (before) => {
                if (lists === null) {
                    return GUEST;
                }
                const { allergens, customerId, savedDishIds } = lists;
                if (customerId === null) {
                    return before;
                }
                const isOther =
                    before.customerId !== null &&
                    before.customerId !== customerId;
                const known = isOther ? GUEST : before;
                return {
                    allergens:
                        hasNewAllergens && !isOther
                            ? known.allergens
                            : (allergens ?? known.allergens),
                    customerId,
                    savedDishIds:
                        hasNewSaved && !isOther
                            ? known.savedDishIds
                            : (savedDishIds ?? known.savedDishIds),
                };
            };
        } catch (error) {
            reportError(error);
            return unchanged;
        }
    }

    function reload(): Promise<void> {
        return readChange().then((change) => setKnown(change));
    }

    const reloadNow = useEffectEvent(reload);

    useSeenAgain(reload);

    useEffect(() => {
        void reloadNow();
    }, []);

    function keepAllergens(allergens: readonly Term[]): void {
        allergenChanges.current += 1;
        setKnown((before) => ({ ...before, allergens }));
    }

    function keepSavedDishes(savedDishIds: readonly Id[]): void {
        savedChanges.current += 1;
        setKnown((before) => ({ ...before, savedDishIds }));
    }

    function conflictsOf({ terms }: Pick<ShownDish, 'terms'>): string[] {
        const avoided = new Set(known.allergens.map(({ id }) => id));
        return terms
            .filter(
                ({ id, kind }) => kind === TermKind.Allergen && avoided.has(id),
            )
            .map(({ name }) => name);
    }

    return (
        <VisitorContext
            value={{
                ...known,
                conflictsOf,
                isSignedIn: known.customerId !== null,
                keepAllergens,
                keepSavedDishes,
                mayOrder,
                reload,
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
