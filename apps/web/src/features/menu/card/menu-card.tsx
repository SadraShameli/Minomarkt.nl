'use client';

import { FilterName } from '@minomarkt/shared/values/measuring';
import { useTranslations } from 'next-intl';
import { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';

import { hasReducedMotion } from '~/components/motion/reduced';
import type { MotionStyle } from '~/components/motion/timing';
import { PanelTone } from '~/components/page/panels';
import { MeasureResults } from '~/features/menu/measure-lists';
import { useInBrowser } from '~/lib/use-in-browser';
import { cn } from '~/lib/utils';

import { type CardCategory, type CardPanel, cardPanels } from './card-data';
import { type AddressFilter, FilterInAddress } from './filter-in-address';
import { MenuCategory } from './menu-category';
import { MENU_WORD_ID, MenuFilter, MenuResults } from './menu-filter';
import {
    cardResult,
    filterCard,
    isFiltering,
    isSameFilter,
} from './menu-filter-state';
import { MenuGuide, MenuSide } from './menu-guide';
import { MenuIndex } from './menu-index';
import { CALM_FADE, useCalmChange } from './use-calm-change';
import { useMenuFilter } from './use-menu-filter';
import {
    END_MARK,
    PANEL_MARK,
    START_MARK,
    useMenuGuide,
} from './use-menu-guide';

export interface MenuCardProps {
    readonly anchor: string;
    readonly categories: readonly CardCategory[];
}

const LINES =
    '[--menu-guide:48px] [--menu-landing:calc(var(--menu-top)+var(--menu-guide)+20px)] [--menu-left:var(--spacing-gutter)] [--menu-top:73px] desktop:[--menu-guide:64px] desktop:[--menu-landing:calc(var(--menu-top)+var(--menu-guide)+32px)] desktop:[--menu-top:104px] navigation:[--menu-guide:0px] navigation:[--menu-left:calc(var(--side-edge)+var(--side-width)+36px)] navigation:[--side-edge:max(16px,calc((100vw-1400px)/2))] navigation:[--side-width:290px]';

const TONES: Readonly<Record<PanelTone, string>> = {
    [PanelTone.Dark]:
        '[--menu-color:var(--color-primary-950)] [--menu-ink:var(--color-white)] [--menu-quiet:var(--color-primary-200)] focus-on-dark',
    [PanelTone.Light]: '[--menu-color:var(--color-primary-100)]',
    [PanelTone.Sand]: '[--menu-color:var(--color-primary-200)]',
    [PanelTone.Terra]:
        '[--menu-color:var(--color-primary-700)] [--menu-ink:var(--color-white)] [--menu-quiet:var(--color-primary-50)] focus-on-dark',
    [PanelTone.Warm]: '[--menu-color:var(--color-primary-300)]',
    [PanelTone.White]:
        '[--menu-color:var(--color-white)] [--menu-rule:var(--color-primary-200)] [--menu-tint:var(--color-primary-100)]',
};

function panelsFor(
    categories: readonly CardCategory[],
    isFiltered: boolean,
): readonly CardPanel[] {
    if (!isFiltered) {
        return cardPanels(categories);
    }
    return categories.length === 0
        ? []
        : [{ categories, tone: PanelTone.Sand }];
}

function isUsual(event: MouseEvent): boolean {
    return (
        event.button === 0 &&
        !(event.altKey || event.ctrlKey || event.metaKey || event.shiftKey)
    );
}

function useLinksElsewhere(
    anchors: readonly string[],
    jumpTo: (anchor: string) => void,
): void {
    const follow = useEffectEvent((event: MouseEvent): void => {
        const link =
            event.target instanceof Element
                ? event.target.closest<HTMLAnchorElement>('a[href*="#"]')
                : null;
        const { origin, pathname } = window.location;
        const anchor = link?.hash.slice(1) ?? '';
        if (
            link &&
            isUsual(event) &&
            !event.defaultPrevented &&
            link.origin === origin &&
            link.pathname === pathname &&
            anchors.includes(anchor)
        ) {
            event.preventDefault();
            jumpTo(anchor);
        }
    });

    useEffect(() => {
        const listen = (event: MouseEvent): void => follow(event);
        window.addEventListener('click', listen);
        return () => window.removeEventListener('click', listen);
    }, []);
}

export function MenuCard({ anchor, categories }: MenuCardProps) {
    const t = useTranslations('common');
    const card = useRef<HTMLDivElement>(null);
    const [isIndexOpen, setIndexOpen] = useState(false);
    const area = useRef<HTMLDivElement>(null);
    const isInBrowser = useInBrowser();
    const [inAddress, setInAddress] = useState<AddressFilter | null>(null);
    const state = useMenuFilter(inAddress);
    const {
        isLeaving,
        shown: filter,
        skipFade,
    } = useCalmChange(state.filter, area, isSameFilter);
    const follow = (read: AddressFilter): void => {
        if (inAddress === null && read.asked.labels.length > 0) {
            skipFade();
        }
        setInAddress(read);
    };
    const isFiltered = isFiltering(filter);
    const shown = useMemo(
        () => filterCard(categories, filter),
        [categories, filter],
    );
    const panels = useMemo(
        () => panelsFor(shown, isFiltered),
        [isFiltered, shown],
    );
    const anchors = categories.map((category) => category.anchor);
    const guide = useMenuGuide(card, {
        all: anchors,
        reveal: () => {
            if (isFiltering(state.filter)) {
                skipFade();
            }
            state.clear();
        },
        shown: shown.map((category) => category.anchor),
    });
    useLinksElsewhere(anchors, guide.jumpTo);

    return (
        <div
            className={cn(
                'relative z-9 -mt-(--radius-panel) scroll-mt-[calc(var(--menu-top)-var(--radius-panel))] [&_:where(a,button)]:scroll-mt-(--menu-landing) [&_:where(a,button)]:scroll-mb-space-105-128',
                LINES,
            )}
            data-leaving={isLeaving || undefined}
            id={anchor}
            ref={card}
        >
            {isInBrowser && <FilterInAddress onRead={follow} />}
            {shown.length > 0 && <MenuSide categories={shown} guide={guide} />}
            <MeasureResults
                filters={{ [FilterName.MenuLabel]: state.labels }}
                results={shown
                    .flatMap(({ dishes }) => dishes.map(({ id }) => id))
                    .join(',')}
            />
            <MenuFilter
                onSend={() => {
                    card.current?.scrollIntoView({
                        behavior: hasReducedMotion() ? 'instant' : 'smooth',
                        block: 'start',
                    });
                }}
                state={state}
            />
            <div className="grid grid-cols-1 rounded-b-panel bg-primary-200">
                <span
                    aria-hidden
                    className="h-px w-px self-start [grid-area:1/1]"
                    {...{ [START_MARK]: '' }}
                />
                {shown.length > 0 && (
                    <MenuGuide
                        categories={shown}
                        guide={guide}
                        onOpenIndex={() => setIndexOpen(true)}
                    />
                )}
                <div
                    className={cn('min-w-0 [grid-area:1/1]', CALM_FADE)}
                    ref={area}
                >
                    <MenuResults
                        hasFailed={state.hasFailed}
                        isFiltered={isFiltered}
                        isWaiting={state.isWaiting}
                        onClear={() => {
                            state.clear();
                            document
                                .getElementById(MENU_WORD_ID)
                                ?.focus({ preventScroll: true });
                        }}
                        result={cardResult(shown, filter, t)}
                    />
                    {panels.map(({ categories: own, tone }, index) => (
                        <div
                            className={cn(
                                'relative z-(--panel-order) -mt-(--radius-panel) rounded-b-panel bg-(--menu-color) ps-(--menu-left) pe-gutter pt-[calc(var(--radius-panel)+var(--spacing-space-33-40))] pb-space-37-45 text-(--menu-ink) [--menu-ink:var(--color-primary-950)] [--menu-quiet:var(--color-primary-900)] desktop:pt-[calc(var(--radius-panel)+72px)] desktop:pb-22',
                                TONES[tone],
                                index === 0 &&
                                    'mt-0 pt-[calc(var(--menu-guide)+26px)] desktop:pt-[calc(var(--menu-guide)+48px)]',
                                index === 0 &&
                                    (isFiltered || state.hasFailed) &&
                                    'pt-0 desktop:pt-0',
                                isFiltered &&
                                    'grid grid-cols-1 gap-space-39-48 pb-space-39-48 desktop:pb-space-39-48',
                                state.isWaiting && 'opacity-50',
                            )}
                            key={own[0]?.id ?? index}
                            style={
                                {
                                    '--panel-order': String(
                                        panels.length - index,
                                    ),
                                } as MotionStyle
                            }
                            {...{ [PANEL_MARK]: tone }}
                        >
                            {own.map((category) => (
                                <MenuCategory
                                    category={category}
                                    isFiltered={isFiltered}
                                    key={category.id}
                                />
                            ))}
                        </div>
                    ))}
                </div>
                <span
                    aria-hidden
                    className="h-px w-px self-end [grid-area:1/1]"
                    {...{ [END_MARK]: '' }}
                />
            </div>
            <MenuIndex
                categories={categories}
                isOpen={isIndexOpen}
                onChoose={(chosen) => {
                    guide.jumpTo(chosen, isFiltering(filter));
                }}
                onOpenChange={setIndexOpen}
            />
        </div>
    );
}
