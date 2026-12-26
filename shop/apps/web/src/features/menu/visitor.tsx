'use client';

import type { Id } from '@minomarkt/shared/shapes/basics';
import type { DishCard } from '@minomarkt/shared/shapes/catalogue';
import type { Term } from '@minomarkt/shared/shapes/choices';
import { TermKind } from '@minomarkt/shared/values/catalogue';
import { usePathname } from 'next/navigation';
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
import { SIGNED_IN_MARKER } from '~/lib/signed-in-marker';

import { readVisitorLists } from './visitor-actions';

interface KnownVisitor {
    readonly allergens: readonly Term[];
    readonly isSignedIn: boolean;
    readonly savedDishIds: readonly Id[];
}

export interface Visitor extends KnownVisitor {
    readonly conflictsOf: (dish: Pick<DishCard, 'terms'>) => string[];
    readonly keepAllergens: (allergens: readonly Term[]) => void;
    readonly keepSavedDishes: (dishIds: readonly Id[]) => void;
    readonly mayOrder: boolean;
    readonly reload: () => Promise<void>;
}

interface VisitorProviderProps {
    readonly children: ReactNode;
    readonly isOrderingOn: boolean;
    readonly readOrdering?: () => Promise<boolean>;
}

const GUEST: KnownVisitor = {
    allergens: [],
    isSignedIn: false,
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

    async function reload(): Promise<void> {
        lastReading.current += 1;
        const reading = lastReading.current;
        if (!isMarkedSignedIn()) {
            setKnown(GUEST);
            return;
        }
        const allergensBefore = allergenChanges.current;
        const savedBefore = savedChanges.current;
        try {
            const lists = await readVisitorLists();
            if (reading !== lastReading.current) {
                return;
            }
            const hasNewAllergens =
                allergensBefore !== allergenChanges.current;
            const hasNewSaved = savedBefore !== savedChanges.current;
            setKnown((before) =>
                lists === null
                    ? GUEST
                    : {
                          allergens: hasNewAllergens
                              ? before.allergens
                              : (lists.allergens ?? before.allergens),
                          isSignedIn: true,
                          savedDishIds: hasNewSaved
                              ? before.savedDishIds
                              : (lists.savedDishIds ?? before.savedDishIds),
                      },
            );
        } catch (error) {
            reportError(error);
        }
    }

    const reloadNow = useEffectEvent(reload);

    useEffect(() => {
        const comeBack = (): void => {
            if (document.visibilityState === 'visible') {
                void reloadNow();
            }
        };
        const showAgain = ({ persisted }: PageTransitionEvent): void => {
            if (persisted) {
                void reloadNow();
            }
        };
        void reloadNow();
        document.addEventListener('visibilitychange', comeBack);
        window.addEventListener('pageshow', showAgain);
        return () => {
            document.removeEventListener('visibilitychange', comeBack);
            window.removeEventListener('pageshow', showAgain);
        };
    }, []);

    function keepAllergens(allergens: readonly Term[]): void {
        allergenChanges.current += 1;
        setKnown((before) => ({ ...before, allergens }));
    }

    function keepSavedDishes(savedDishIds: readonly Id[]): void {
        savedChanges.current += 1;
        setKnown((before) => ({ ...before, savedDishIds }));
    }

    function conflictsOf({ terms }: Pick<DishCard, 'terms'>): string[] {
        const avoided = new Set(known.allergens.map(({ id }) => id));
        return terms
            .filter(
                ({ id, kind }) =>
                    kind === TermKind.Allergen && avoided.has(id),
            )
            .map(({ name }) => name);
    }

    return (
        <VisitorContext
            value={{
                ...known,
                conflictsOf,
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
