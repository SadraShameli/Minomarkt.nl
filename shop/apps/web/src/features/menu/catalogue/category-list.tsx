'use client';

import Link from 'next/link';
import {
    type ComponentProps,
    type ReactNode,
    useEffect,
    useRef,
} from 'react';

import { hasReducedMotion } from '~/components/motion/reduced';
import type { MotionStyle } from '~/components/motion/timing';
import { useList, WAITING_FADE } from '~/components/page/list';
import { ScrollArea } from '~/components/ui/scroll-area';
import { toggleVariants } from '~/components/ui/toggle';
import { unbroken } from '~/lib/unbroken';
import { cn } from '~/lib/utils';

import { showListStart, useCatalogueWish } from './catalogue-wish';
import {
    addressesOf,
    type CategoryRow,
    groupAround,
    isActiveRow,
    shortKindName,
} from './category-rows';
import { FilterButton } from './filter-sheet';
import { GLIDE_AREA, GLIDES_FROM, GLIDING_MARKER } from './gliding';
import { CatalogueSearch } from './search-field';
import {
    addressOfSelection,
    inCategories,
    isSameList,
    type Selection,
} from './selection';

export interface ShownCategoryRow
    extends Pick<CategoryRow, 'categories' | 'count' | 'name'> {
    readonly picture: ReactNode;
}

interface CategoryRowsProps {
    readonly linkClassName: string;
    readonly markerClassName?: string;
    readonly onChoose: () => void;
    readonly rowClassName?: string;
    readonly rows: readonly ShownCategoryRow[];
}

const ACTIVE = '[aria-current]';
const FIRST_ROW_MS = 60;
const NEXT_ROW_MS = 22;

function scrollParent(element: HTMLElement): HTMLElement | null {
    let parent = element.parentElement;
    while (
        parent &&
        !/auto|scroll/.test(getComputedStyle(parent).overflowY) &&
        !/auto|scroll/.test(getComputedStyle(parent).overflowX)
    ) {
        parent = parent.parentElement;
    }
    return parent;
}

function showInside(chosen: HTMLElement, isSmooth: boolean): void {
    const view = scrollParent(chosen);
    if (!view || view === document.documentElement || view === document.body) {
        return;
    }
    const own = chosen.getBoundingClientRect();
    const room = view.getBoundingClientRect();
    const isCut =
        own.top < room.top ||
        own.bottom > room.bottom ||
        own.left < room.left ||
        own.right > room.right;
    if (isCut) {
        view.scrollBy({
            behavior:
                isSmooth && !hasReducedMotion() ? 'smooth' : 'instant',
            left: own.left - room.left - (room.width - own.width) / 2,
            top: own.top - room.top - (room.height - own.height) / 2,
        });
    }
}

function useChosenInView(active: string) {
    const rows = useRef<HTMLUListElement>(null);
    const hasShown = useRef(false);

    useEffect(() => {
        const chosen = rows.current?.querySelector<HTMLElement>(ACTIVE);
        if (chosen) {
            showInside(chosen, hasShown.current);
        }
        hasShown.current = true;
    }, [active]);

    return rows;
}

function CategoryLink({
    onChoose,
    to,
    ...props
}: Omit<ComponentProps<typeof Link>, 'href'> & {
    readonly onChoose: () => void;
    readonly to: Selection;
}) {
    const { book, choose } = useCatalogueWish();

    return (
        <Link
            data-slot="list-choice"
            href={addressOfSelection(to, book)}
            onNavigate={(event) => {
                event.preventDefault();
                choose(to);
                onChoose();
            }}
            prefetch={false}
            scroll={false}
            {...props}
        />
    );
}

export function CategoryRows({
    linkClassName,
    markerClassName,
    onChoose,
    rowClassName,
    rows,
}: CategoryRowsProps) {
    const { chosen, isAsking, wished } = useCatalogueWish();
    const place = useChosenInView(wished.categories.join());
    const hidesCounts = wished.word !== '' || chosen.length > 0;
    const word = isAsking ? wished.word : '';

    return (
        <ul className={cn('grid gap-1', GLIDE_AREA)} ref={place}>
            {rows.map((row, index) => {
                const { categories, count, name, picture } = row;
                const isActive = isActiveRow(row, wished);
                return (
                    <li
                        className={rowClassName}
                        key={categories.join() || 'everything'}
                        style={
                            {
                                '--row-wait': `${FIRST_ROW_MS + index * NEXT_ROW_MS}ms`,
                            } as MotionStyle
                        }
                    >
                        <CategoryLink
                            aria-current={isActive || undefined}
                            className={cn(
                                'grid items-center leading-[1.1] font-bold transition-colors hover:bg-primary-900 focus-visible:-outline-offset-3 aria-current:bg-primary-100 aria-current:text-primary-950 aria-current:[--focus-ring:var(--color-primary-700)] supports-[anchor-scope:--chosen]:aria-current:bg-transparent',
                                isActive && GLIDES_FROM,
                                linkClassName,
                            )}
                            data-drawing-area=""
                            onChoose={onChoose}
                            to={inCategories({ word }, categories)}
                        >
                            {picture}
                            <span className="min-w-0">{unbroken(name)}</span>
                            <span
                                className={cn(
                                    'text-15 font-semibold tabular-nums',
                                    hidesCounts && 'invisible',
                                )}
                            >
                                {count}
                            </span>
                        </CategoryLink>
                    </li>
                );
            })}
            <li
                aria-hidden
                className={cn(
                    GLIDING_MARKER,
                    'rounded-corner-14 bg-primary-100 [ul:not(:has([aria-current]))>&]:opacity-0',
                    markerClassName,
                )}
            />
        </ul>
    );
}

export function CategoryList({
    count,
    rows,
}: {
    readonly count: string;
    readonly rows: readonly ShownCategoryRow[];
}) {
    const { isWaiting, problem } = useList();

    return (
        <div className="pointer-events-auto sticky top-28 flex max-h-[calc(100svh-128px)] flex-col gap-space-10 rounded-corner-30 bg-primary-950 p-space-14 text-white shadow-[0_18px_20px] shadow-primary-950/26 transition-[opacity,translate] duration-800 ease-soft [--side-row:clamp(37px,calc((100svh-316px)/12),48px)] focus-on-dark motion-reduce:transition-none starting:translate-y-15 starting:opacity-0 [@media(scripting:none)]:static [@media(scripting:none)]:max-h-none">
            <CatalogueSearch className="block flex-none text-primary-950 [&_[data-slot=input-group]]:h-size-52" />
            <div className="flex flex-none items-center justify-between gap-space-12 pl-space-10 text-16 font-semibold">
                <p
                    aria-busy={isWaiting}
                    className={WAITING_FADE}
                    role="status"
                >
                    {problem ?? unbroken(count)}
                </p>
                <FilterButton className="ml-auto h-11 gap-2 pr-space-18 pl-space-14 [@media(scripting:none)]:hidden" />
            </div>
            <ScrollArea
                aria-label="Categorie"
                className="flex min-h-0 flex-auto flex-col rounded-corner-14"
                render={<nav />}
            >
                <CategoryRows
                    linkClassName="min-h-(--side-row) grid-cols-[calc(var(--side-row)-14px)_minmax(0,1fr)_auto] gap-space-12 rounded-corner-14 py-[7px] pr-space-16 pl-space-9 text-17"
                    onChoose={() => showListStart(false)}
                    rows={rows}
                />
            </ScrollArea>
        </div>
    );
}

export function CategoryKinds({ className }: { readonly className?: string }) {
    const { groups, isAsking, wished } = useCatalogueWish();
    const group = groupAround(wished, groups);
    const place = useChosenInView(wished.categories.join());
    if (group === null) {
        return null;
    }
    const word = isAsking ? wished.word : '';
    const all = addressesOf(group);
    const choices = [
        { categories: all, name: group.everything },
        ...group.categories.map(({ address, name }) => ({
            categories: [address],
            name: shortKindName(name, group),
        })),
    ];

    return (
        <nav aria-label={group.title} className={className}>
            <ul
                className={cn(
                    '-mx-gutter no-scrollbar flex gap-1.5 overflow-x-auto overscroll-x-contain px-gutter py-1.5 desktop:mx-0 desktop:flex-wrap desktop:gap-2 desktop:overflow-visible desktop:px-0 desktop:py-1',
                    GLIDE_AREA,
                )}
                ref={place}
            >
                {choices.map(({ categories, name }) => {
                    const isActive = isSameList(
                        categories,
                        wished.categories,
                    );
                    return (
                        <li key={categories.join()}>
                            <CategoryLink
                                aria-current={isActive || undefined}
                                className={cn(
                                    toggleVariants(),
                                    'aria-current:bg-primary-950 aria-current:text-white supports-[anchor-scope:--chosen]:aria-current:bg-transparent',
                                    isActive && GLIDES_FROM,
                                )}
                                onChoose={() => showListStart(false)}
                                to={inCategories({ word }, categories)}
                            >
                                {unbroken(name)}
                            </CategoryLink>
                        </li>
                    );
                })}
                <li
                    aria-hidden
                    className={cn(
                        GLIDING_MARKER,
                        'rounded-pill bg-primary-950 [ul:not(:has([aria-current]))>&]:opacity-0',
                    )}
                />
            </ul>
        </nav>
    );
}
