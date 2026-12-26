'use client';

import {
    createContext,
    type ReactNode,
    useContext,
    useMemo,
    useState,
} from 'react';

import { DISHES_ANCHOR } from '~/components/frame/bar-rules';
import { hasReducedMotion } from '~/components/motion/reduced';
import { ListStep, useList } from '~/components/page/list';

import {
    type CategoryGroup,
    type ChosenFilter,
    chosenFilters,
} from './category-rows';
import {
    addressOfSelection,
    type CatalogueBook,
    type Selection,
    selectionAt,
} from './selection';

export interface CatalogueWish {
    readonly book: CatalogueBook;
    readonly choose: (selection: Selection, step?: ListStep) => void;
    readonly chosen: readonly ChosenFilter[];
    readonly groups: readonly CategoryGroup[];
    readonly isAsking: boolean;
    readonly isFilterOpen: boolean;
    readonly setFilterOpen: (isOpen: boolean) => void;
    readonly shown: Selection;
    readonly wished: Selection;
}

interface CatalogueWishProviderProps {
    readonly book: CatalogueBook;
    readonly children: ReactNode;
    readonly groups: readonly CategoryGroup[];
    readonly selection: Selection;
}

const STACKED = '(max-width: 1000px)';
const STACKED_GAP = 14;
const GAP = 24;

const WishContext = createContext<CatalogueWish | null>(null);

export function CatalogueWishProvider({
    book,
    children,
    groups,
    selection,
}: CatalogueWishProviderProps) {
    const { asked, move } = useList();
    const [isFilterOpen, setFilterOpen] = useState(false);
    const wished = useMemo(
        () => (asked === null ? selection : selectionAt(asked, book)),
        [asked, book, selection],
    );

    return (
        <WishContext
            value={{
                book,
                choose: (next, step = ListStep.New) => {
                    move(addressOfSelection(next, book), step);
                },
                chosen: chosenFilters(wished, groups, book),
                groups,
                isAsking: asked !== null,
                isFilterOpen,
                setFilterOpen,
                shown: selection,
                wished,
            }}
        >
            {children}
        </WishContext>
    );
}

export function useCatalogueWish(): CatalogueWish {
    const wish = useContext(WishContext);
    if (wish === null) {
        throw new Error('A part of the order page stands outside its state');
    }
    return wish;
}

export function showListStart(isSmooth: boolean): void {
    const list = document.getElementById(DISHES_ANCHOR);
    if (!list) {
        return;
    }
    const isStacked = window.matchMedia(STACKED).matches;
    const headerBottom =
        document.querySelector('header')?.getBoundingClientRect().bottom ?? 0;
    const start =
        list.getBoundingClientRect().top +
        Number.parseFloat(getComputedStyle(list).paddingTop);
    if (isStacked || start < headerBottom) {
        window.scrollTo({
            behavior:
                isSmooth && isStacked && !hasReducedMotion()
                    ? 'smooth'
                    : 'instant',
            top:
                start +
                window.scrollY -
                headerBottom -
                (isStacked ? STACKED_GAP : GAP),
        });
    }
}
