'use client';

import type { Id } from '@minomarkt/shared/shapes/basics';
import type { DishCard as DishCardShape } from '@minomarkt/shared/shapes/catalogue';
import { ListName } from '@minomarkt/shared/shapes/measuring';
import type { DepositMode } from '@minomarkt/shared/values/order';
import {
    createContext,
    type ReactNode,
    useContext,
    useEffect,
    useEffectEvent,
    useRef,
    useState,
} from 'react';

import { DishCard, useVisitor } from '~/features/menu';
import { useRouter } from '~/lib/i18n/navigation';

const HEART = 'button[aria-pressed]';
const TILE = '[data-saved-tile]';
const STAYING_TILE = `${TILE}:not([data-leaving])`;

const RemovedContext = createContext<ReadonlySet<Id>>(new Set());

function useRemovedDishes(): ReadonlySet<Id> {
    const { isSignedIn, savedDishIds } = useVisitor();
    const [known, setKnown] = useState(savedDishIds);
    const [removed, setRemoved] = useState<ReadonlySet<Id>>(new Set());

    if (known !== savedDishIds) {
        setKnown(savedDishIds);
        if (isSignedIn) {
            setRemoved(
                new Set(
                    [...removed, ...known].filter(
                        (id) => !savedDishIds.includes(id),
                    ),
                ),
            );
        }
    }

    return removed;
}

function useFreshList(shownIds: readonly Id[]): void {
    const router = useRouter();
    const { isSignedIn, savedDishIds } = useVisitor();
    const refreshWhenOther = useEffectEvent(() => {
        if (isSignedIn && savedDishIds.join(',') !== shownIds.join(',')) {
            router.refresh();
        }
    });

    useEffect(() => {
        refreshWhenOther();
    }, [savedDishIds]);
}

function nextHeart(place: HTMLElement, tile: HTMLElement): HTMLElement | null {
    const tiles = [...place.querySelectorAll<HTMLElement>(TILE)];
    const from = tiles.indexOf(tile);
    const staying = [
        ...tiles.slice(from + 1),
        ...tiles.slice(0, from).toReversed(),
    ].find((other) => other.matches(STAYING_TILE));
    return staying?.querySelector<HTMLElement>(HEART) ?? null;
}

interface SavedPlaceProps {
    readonly children: ReactNode;
    readonly dishIds: readonly Id[];
    readonly empty: ReactNode;
}

export function SavedPlace({ children, dishIds, empty }: SavedPlaceProps) {
    const place = useRef<HTMLDivElement>(null);
    const removed = useRemovedDishes();
    useFreshList(dishIds);
    const isAllRemoved = dishIds.every((id) => removed.has(id));

    useEffect(() => {
        const { activeElement } = document;
        const tile = activeElement?.closest<HTMLElement>(TILE);
        if (place.current && tile?.matches('[data-leaving]')) {
            (nextHeart(place.current, tile) ?? place.current).focus({
                preventScroll: true,
            });
        }
    }, [removed]);

    useEffect(() => {
        if (isAllRemoved && dishIds.length > 0) {
            place.current?.focus({ preventScroll: true });
            place.current?.scrollIntoView({ block: 'nearest' });
        }
    }, [dishIds.length, isAllRemoved]);

    return (
        <RemovedContext value={removed}>
            <div
                className="scroll-mt-[94px] outline-none desktop:scroll-mt-[132px]"
                ref={place}
                tabIndex={-1}
            >
                {isAllRemoved ? empty : children}
            </div>
        </RemovedContext>
    );
}

interface SavedTilesProps {
    readonly depositMode: DepositMode;
    readonly dishes: readonly DishCardShape[];
}

export function SavedTiles({ depositMode, dishes }: SavedTilesProps) {
    const removed = useContext(RemovedContext);

    return (
        <ul className="grid grid-cols-[minmax(0,1fr)] gap-[11px] desktop:grid-cols-3 desktop:gap-4 min-[1001px]:grid-cols-4 min-[1241px]:grid-cols-5">
            {dishes.map((dish) => {
                const isLeaving = removed.has(dish.id);
                return (
                    <li
                        className="transition-[opacity,scale,display] transition-discrete duration-300 data-leaving:hidden data-leaving:scale-94 data-leaving:opacity-0 motion-reduce:transition-none"
                        data-leaving={isLeaving ? '' : undefined}
                        data-saved-tile=""
                        inert={isLeaving}
                        key={dish.id}
                    >
                        <DishCard
                            depositMode={depositMode}
                            dish={dish}
                            heading="h2"
                            listName={ListName.Wishlist}
                        />
                    </li>
                );
            })}
        </ul>
    );
}
