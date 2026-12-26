'use client';

import { type ReactNode, useEffect, useRef, useState } from 'react';

import { PageBar } from '~/components/frame/page-bar';
import { Icon, IconName } from '~/components/icons';
import { cn } from '~/lib/utils';

import { showListStart, useCatalogueWish } from './catalogue-wish';
import { CategoryDrawer } from './category-drawer';
import type { ShownCategoryRow } from './category-list';
import { chosenGroup } from './category-rows';
import { chosenCategories } from './filter-dishes';
import { FilterButton } from './filter-sheet';
import { BarSearch, SEARCH_LABEL } from './search-field';
import { nameOf, PlaceKind } from './selection';

interface CatalogueBarProps {
    readonly drawing: ReactNode;
    readonly rows: readonly ShownCategoryRow[];
}

const LONG_NAME = 16;
const SPACE_BEFORE_LAST_WORD = / (?=\S* )/g;

const BUTTON =
    'h-(--bar-button) flex-none rounded-pill bg-primary-100 text-17 font-bold transition-colors hover:bg-primary-200 focus-visible:rounded-pill max-[359px]:text-[14px]';

function useBarName(): string {
    const { book, groups, wished } = useCatalogueWish();
    const group = chosenGroup(wished, groups);
    const categories = chosenCategories(wished);
    const [only] = categories;
    if (group !== null) {
        return group.title;
    }
    if (categories.length > 1) {
        return `${categories.length} categorieën`;
    }
    return only === undefined
        ? 'Categorieën'
        : nameOf(book, { address: only, kind: PlaceKind.Category });
}

export function CatalogueBar({ drawing, rows }: CatalogueBarProps) {
    const { shown } = useCatalogueWish();
    const [isListOpen, setListOpen] = useState(false);
    const [isSearching, setSearching] = useState(shown.word !== '');
    const [knownWord, setKnownWord] = useState(shown.word);
    const loupe = useRef<HTMLButtonElement>(null);
    const [isPressed, setPressed] = useState(false);
    const owesFocus = useRef(false);
    const name = useBarName();
    const isLong = name.length >= LONG_NAME;

    if (knownWord !== shown.word) {
        setKnownWord(shown.word);
        if (shown.word !== '') {
            setSearching(true);
        }
    }

    useEffect(() => {
        if (!isSearching && owesFocus.current) {
            owesFocus.current = false;
            loupe.current?.focus({ preventScroll: true });
        }
    }, [isSearching]);

    return (
        <>
            <PageBar
                aria-label="Categorie, filters en zoeken"
                className={cn(
                    'inset-x-3 bottom-[calc(max(16px,env(safe-area-inset-bottom,0px))+var(--keyboard,0px))] max-w-[calc(100%-24px)] items-center gap-1.5 [--bar-button:var(--spacing-size-54)] desktop:bottom-[calc(max(16px,env(safe-area-inset-bottom,0px))+var(--keyboard,0px))] min-[1001px]:hidden large-text:flex-row large-text:flex-wrap large-text:gap-1.5 large-text:rounded-[32px] [@media(scripting:none)]:hidden',
                    isLong && 'max-[411px]:[--bar-button:56px]',
                )}
                role="navigation"
            >
                <div className="contents" inert={isSearching}>
                    <button
                        aria-expanded={isListOpen}
                        aria-haspopup="dialog"
                        className={cn(
                            BUTTON,
                            'grid min-w-0 flex-1 grid-cols-[calc(var(--spacing-size-54)-18px)_minmax(0,1fr)] items-center gap-[7px] pr-space-13 pl-space-9 text-left leading-[1.05] max-[359px]:gap-[5px] max-[359px]:px-1.5 min-[375px]:grid-cols-[calc(var(--spacing-size-54)-18px)_minmax(0,1fr)_var(--spacing-size-18)] min-[600px]:flex-[0_1_340px] large-text:flex-[1_0_100%]',
                        )}
                        data-drawing-area=""
                        onClick={() => setListOpen(true)}
                        type="button"
                    >
                        <span
                            aria-hidden
                            className="grid size-[calc(var(--spacing-size-54)-18px)] place-items-center [&_svg]:size-full"
                        >
                            {drawing}
                        </span>
                        <span
                            className={cn(isLong && 'max-[411px]:w-min')}
                        >
                            {name.replaceAll(
                                SPACE_BEFORE_LAST_WORD,
                                '\u00A0',
                            )}
                        </span>
                        <Icon
                            className="hidden h-auto w-full rotate-180 min-[375px]:block"
                            name={IconName.Chevron}
                        />
                    </button>
                    <FilterButton
                        className={cn(
                            BUTTON,
                            'relative gap-[7px] pr-space-16 pl-space-14 max-[359px]:gap-[5px] max-[359px]:px-2.5 large-text:flex-1 large-text:justify-center',
                        )}
                        countClassName="absolute -top-1 right-0 h-size-22 min-w-size-22 px-1.5 text-[14px] leading-(--spacing-size-22)"
                    />
                    <button
                        aria-label={SEARCH_LABEL}
                        className={cn(
                            BUTTON,
                            'grid w-(--bar-button) place-items-center [&_svg]:size-size-22',
                        )}
                        onClick={() => {
                            setPressed(true);
                            setSearching(true);
                            showListStart(true);
                        }}
                        ref={loupe}
                        type="button"
                    >
                        <Icon name={IconName.Search} />
                    </button>
                </div>
                {isSearching && (
                    <BarSearch
                        className="absolute inset-0 p-1.5 transition-[clip-path] duration-320 ease-soft [clip-path:inset(0)] motion-reduce:transition-none starting:[clip-path:inset(0_0_0_100%)]"
                        onClose={(isByKeyboard) => {
                            owesFocus.current = isByKeyboard;
                            setPressed(false);
                            setSearching(false);
                        }}
                        takesFocus={isPressed}
                    />
                )}
            </PageBar>
            <CategoryDrawer
                isOpen={isListOpen}
                onOpenChange={setListOpen}
                rows={rows}
            />
        </>
    );
}
