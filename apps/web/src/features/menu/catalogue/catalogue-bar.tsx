'use client';

import { ChevronDown, Search } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { type ReactNode, useEffect, useRef, useState } from 'react';

import { PageBar } from '~/components/frame/page-bar';
import { Button } from '~/components/ui/button';
import { CartLinkAbove } from '~/features/menu/cart-link';
import { cn } from '~/lib/utils';

import { showListStart, useCatalogueWish } from './catalogue-wish';
import { CategoryDrawer } from './category-drawer';
import type { ShownCategoryRow } from './category-list';
import { chosenGroup } from './category-rows';
import { chosenCategories } from './filter-dishes';
import { FilterButton } from './filter-parts';
import { BarSearch } from './search-field';
import { nameOf, PlaceKind } from './selection';

interface CatalogueBarProps {
    readonly drawing: ReactNode;
    readonly rows: readonly ShownCategoryRow[];
}

const LONG_NAME = 16;
const SPACE_BEFORE_LAST_WORD = / (?=\S* )/g;

const BUTTON =
    'h-(--bar-button) text-16-17 max-[359px]:text-[14px] large-text:min-h-(--bar-button)';

function useBarName(): string {
    const t = useTranslations('menu.catalogue');
    const { book, groups, wished } = useCatalogueWish();
    const group = chosenGroup(wished, groups);
    const categories = chosenCategories(wished);
    const [only] = categories;
    if (group !== null) {
        return group.title;
    }
    if (categories.length > 1) {
        return t('several', { count: categories.length });
    }
    return only === undefined
        ? t('categories')
        : nameOf(book, { address: only, kind: PlaceKind.Category });
}

export function CatalogueBar({ drawing, rows }: CatalogueBarProps) {
    const t = useTranslations('menu.catalogue');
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
                aria-label={t('bar')}
                className={cn(
                    'inset-x-3 bottom-[calc(max(16px,env(safe-area-inset-bottom,0px))+var(--keyboard,0px))] max-w-[calc(100%-24px)] items-center gap-1.5 [--bar-button:var(--spacing-size-46-54)] desktop:bottom-[calc(max(16px,env(safe-area-inset-bottom,0px))+var(--keyboard,0px))] min-[1001px]:hidden large-text:flex-row large-text:flex-wrap large-text:gap-1.5 large-text:rounded-[32px] [@media(scripting:none)]:hidden',
                    isLong && 'max-[411px]:[--bar-button:56px]',
                )}
                data-catalogue-bar=""
                role="navigation"
            >
                <CartLinkAbove />
                <div className="contents" inert={isSearching}>
                    <Button
                        aria-expanded={isListOpen}
                        aria-haspopup="dialog"
                        className={cn(
                            BUTTON,
                            "grid min-w-0 flex-1 grid-cols-[calc(var(--spacing-size-46-54)-18px)_minmax(0,1fr)] gap-[7px] ps-space-8-9 pe-space-11-13 text-start leading-[1.05] whitespace-normal max-[359px]:gap-[5px] max-[359px]:px-1.5 min-[375px]:grid-cols-[calc(var(--spacing-size-46-54)-18px)_minmax(0,1fr)_var(--spacing-size-16-18)] min-[600px]:flex-[0_1_340px] large-text:flex-[1_0_100%] large-text:text-start [&_svg:not([class*='size-'])]:size-full",
                        )}
                        data-drawing-area=""
                        onClick={() => setListOpen(true)}
                        size="none"
                        variant="soft"
                    >
                        <span
                            aria-hidden
                            className="grid size-[calc(var(--spacing-size-46-54)-18px)] place-items-center"
                        >
                            {drawing}
                        </span>
                        <span className={cn(isLong && 'max-[411px]:w-min')}>
                            {name.replaceAll(SPACE_BEFORE_LAST_WORD, '\u00A0')}
                        </span>
                        <ChevronDown className="hidden size-size-16-18 rotate-180 min-[375px]:block" />
                    </Button>
                    <FilterButton
                        className={cn(
                            BUTTON,
                            'relative gap-[7px] ps-space-12-14 pe-space-14-16 max-[359px]:gap-[5px] max-[359px]:px-2.5 large-text:flex-1 large-text:justify-center',
                        )}
                        countClassName="absolute -top-1 end-0 h-size-20-22 min-w-size-20-22 px-1.5 text-[14px] leading-(--spacing-size-20-22)"
                    />
                    <Button
                        aria-label={t('search')}
                        className={cn(BUTTON, 'w-(--bar-button)')}
                        onClick={() => {
                            setPressed(true);
                            setSearching(true);
                            showListStart(true);
                        }}
                        ref={loupe}
                        size="none"
                        variant="soft"
                    >
                        <Search className="size-size-20-22" />
                    </Button>
                </div>
                {isSearching && (
                    <BarSearch
                        className="absolute inset-0 p-1.5 transition-[clip-path] duration-320 ease-soft [clip-path:inset(0)] starting:[clip-path:inset(0_0_0_100%)] rtl:starting:[clip-path:inset(0_100%_0_0)]"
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
