'use client';

import { type MouseEvent, useEffect, useRef } from 'react';

import { Icon, IconName } from '~/components/icons';
import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { PanelTone } from '~/components/page/panels';
import { ScrollArea } from '~/components/ui/scroll-area';
import { unbroken } from '~/lib/unbroken';
import { cn } from '~/lib/utils';

import {
    GLIDE_AREA,
    GLIDES_FROM,
    GLIDING_MARKER,
} from '../catalogue/gliding';
import { showInside } from '../show-inside';
import type { CardCategory } from './card-data';
import { CALM_FADE } from './use-calm-change';
import type { MenuGuideState } from './use-menu-guide';

interface GuideProps {
    readonly categories: readonly CardCategory[];
    readonly guide: MenuGuideState;
}

interface MenuGuideProps extends GuideProps {
    readonly onOpenIndex: () => void;
}

const LABEL = 'Menusecties';
const ACTIVE = '[aria-current]';

const TONES: Readonly<Record<PanelTone, string>> = {
    [PanelTone.Dark]:
        '[--guide-color:var(--color-primary-950)] [--guide-ink:var(--color-white)] focus-on-dark',
    [PanelTone.Light]: '[--guide-color:var(--color-primary-100)]',
    [PanelTone.Sand]: '[--guide-color:var(--color-primary-200)]',
    [PanelTone.Terra]:
        '[--guide-color:var(--color-primary-700)] [--guide-ink:var(--color-white)] focus-on-dark',
    [PanelTone.Warm]: '[--guide-color:var(--color-primary-300)]',
    [PanelTone.White]:
        '[--guide-color:var(--color-white)] [--guide-soft:var(--color-primary-100)]',
};

export function isPlainClick({
    altKey,
    ctrlKey,
    metaKey,
    shiftKey,
}: MouseEvent): boolean {
    return !(altKey || ctrlKey || metaKey || shiftKey);
}

function useActiveInView(active: string | null) {
    const row = useRef<HTMLUListElement>(null);
    const hasShown = useRef(false);

    useEffect(() => {
        const link = row.current?.querySelector<HTMLElement>(ACTIVE);
        if (link) {
            showInside(link, hasShown.current);
        }
        hasShown.current = true;
    }, [active]);

    return row;
}

function GuideLink({
    category: { anchor, dishes, name },
    className,
    guide: { active, jumpTo },
    showsCount = false,
}: {
    readonly category: CardCategory;
    readonly className: string;
    readonly guide: MenuGuideState;
    readonly showsCount?: boolean;
}) {
    const isActive = anchor === active;

    return (
        <a
            aria-current={isActive || undefined}
            className={cn(
                'items-center font-bold focus-visible:-outline-offset-3',
                isActive && GLIDES_FROM,
                className,
            )}
            href={`#${anchor}`}
            onClick={(event) => {
                if (isPlainClick(event)) {
                    event.preventDefault();
                    jumpTo(anchor);
                }
            }}
        >
            {unbroken(name)}
            {showsCount && (
                <span className="text-15 font-semibold tabular-nums">
                    {dishes.length}
                </span>
            )}
        </a>
    );
}

export function MenuGuide({
    categories,
    guide,
    onOpenIndex,
}: MenuGuideProps) {
    const row = useActiveInView(guide.active);

    return (
        <nav
            aria-label={LABEL}
            className={cn(
                "sticky top-(--menu-top) z-20 mb-[calc(var(--radius-panel)+var(--spacing-space-24))] h-(--menu-guide) min-w-0 self-start text-(--guide-ink) [--guide-ink:var(--color-primary-950)] [--guide-soft:color-mix(in_srgb,var(--guide-ink)_11%,transparent)] [grid-area:1/1] before:pointer-events-none before:absolute before:inset-x-0 before:top-[calc(-1*var(--menu-top))] before:bottom-0 before:bg-(--guide-color) before:opacity-0 before:content-[''] navigation:invisible [@media(scripting:none)]:before:top-0 [@media(scripting:none)]:before:opacity-100",
                TONES[guide.tone],
                guide.isStuck && 'before:opacity-100',
            )}
        >
            <Enter
                className={cn(
                    'relative flex h-full items-center gap-0.5 pl-[11px] transition-[opacity,visibility] desktop:gap-1.5 desktop:pl-gutter',
                    guide.isLeaving && 'invisible opacity-0',
                )}
                effect={EntranceEffect.Row}
            >
                <button
                    aria-haspopup="dialog"
                    className="flex h-size-48 w-11 flex-none items-center justify-center gap-space-10 rounded-pill bg-(--guide-soft) text-18 font-bold transition-colors hover:bg-(--guide-ink)/20 focus-visible:-outline-offset-3 desktop:w-auto desktop:px-5 [&_svg]:size-size-22 [@media(scripting:none)]:hidden"
                    onClick={onOpenIndex}
                    type="button"
                >
                    <Icon name={IconName.List} />
                    <span className="max-desktop:sr-only">Hele kaart</span>
                </button>
                <ul
                    className={cn(
                        'no-scrollbar flex min-w-0 snap-x snap-mandatory scroll-pl-1 gap-1 overflow-x-auto overscroll-x-contain py-2 pr-space-20 pl-1 desktop:scroll-pl-0 desktop:pr-gutter desktop:pl-0',
                        GLIDE_AREA,
                        CALM_FADE,
                    )}
                    ref={row}
                >
                    {categories.map((category) => (
                        <li
                            className="flex-none snap-start"
                            key={category.id}
                        >
                            <GuideLink
                                category={category}
                                className="flex h-size-48 rounded-pill px-3.5 text-[16px] whitespace-nowrap transition-colors duration-300 hover:bg-(--guide-soft) aria-current:bg-(--guide-ink) aria-current:text-(--guide-color) supports-[anchor-scope:--chosen]:aria-current:bg-transparent desktop:px-5 desktop:text-[18px]"
                                guide={guide}
                            />
                        </li>
                    ))}
                    <li
                        aria-hidden
                        className={cn(
                            GLIDING_MARKER,
                            'rounded-pill bg-(--guide-ink)',
                        )}
                    />
                </ul>
            </Enter>
        </nav>
    );
}

export function MenuSide({ categories, guide }: GuideProps) {
    const rows = useActiveInView(guide.active);
    const isDark = guide.sideTone === PanelTone.Dark;

    return (
        <aside className="pointer-events-none absolute top-[calc(var(--radius-panel)+48px)] bottom-22 left-(--side-edge) z-21 hidden w-(--side-width) navigation:block">
            <div
                className={cn(
                    'pointer-events-auto sticky top-28 flex max-h-[calc(100svh-128px)] flex-col overflow-clip rounded-corner-30 bg-primary-950 p-space-14 text-white shadow-[0_18px_20px] shadow-primary-950/26 transition-[background-color,opacity,translate] duration-[300ms,800ms,800ms] ease-soft focus-on-dark motion-reduce:transition-none starting:translate-y-15 starting:opacity-0',
                    isDark && 'bg-primary-900',
                )}
            >
                <ScrollArea
                    aria-label={LABEL}
                    className="flex min-h-0 flex-auto flex-col rounded-corner-14"
                    render={<nav />}
                >
                    <ul
                        className={cn(
                            'grid gap-[3px]',
                            GLIDE_AREA,
                            CALM_FADE,
                        )}
                        ref={rows}
                    >
                        {categories.map((category) => (
                            <li key={category.id}>
                                <GuideLink
                                    category={category}
                                    className={cn(
                                        'grid min-h-[clamp(34px,calc((100svh-160px)/17-3px),46px)] grid-cols-[minmax(0,1fr)_auto] gap-space-12 rounded-corner-14 px-space-16 py-1 text-17 leading-[1.1] transition-colors not-aria-current:hover:bg-primary-900 aria-current:bg-primary-100 aria-current:text-primary-950 supports-[anchor-scope:--chosen]:aria-current:bg-transparent',
                                        isDark &&
                                            'not-aria-current:hover:bg-primary-800',
                                    )}
                                    guide={guide}
                                    showsCount
                                />
                            </li>
                        ))}
                        <li
                            aria-hidden
                            className={cn(
                                GLIDING_MARKER,
                                'rounded-corner-14 bg-primary-100',
                            )}
                        />
                    </ul>
                </ScrollArea>
            </div>
        </aside>
    );
}
