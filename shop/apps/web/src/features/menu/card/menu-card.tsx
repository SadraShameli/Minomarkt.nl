'use client';

import { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';

import type { MotionStyle } from '~/components/motion/timing';
import { PanelTone } from '~/components/page/panels';
import { cn } from '~/lib/utils';

import { type CardCategory, cardPanels } from './card-data';
import { MenuCategory } from './menu-category';
import { MenuGuide, MenuSide } from './menu-guide';
import { MenuIndex } from './menu-index';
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
    const card = useRef<HTMLDivElement>(null);
    const [isIndexOpen, setIndexOpen] = useState(false);
    const anchors = useMemo(
        () => categories.map((category) => category.anchor),
        [categories],
    );
    const panels = useMemo(() => cardPanels(categories), [categories]);
    const guide = useMenuGuide(card, anchors);
    useLinksElsewhere(anchors, guide.jumpTo);

    return (
        <div
            className={cn(
                'relative z-9 -mt-(--radius-panel) scroll-mt-[calc(var(--menu-top)-var(--radius-panel))] [&_:where(a,button)]:scroll-mt-(--menu-landing) [&_:where(a,button)]:scroll-mb-space-128',
                LINES,
            )}
            id={anchor}
            ref={card}
        >
            <MenuSide categories={categories} guide={guide} />
            <div className="grid grid-cols-1 rounded-b-panel bg-primary-200">
                <span
                    aria-hidden
                    className="h-px w-px self-start [grid-area:1/1]"
                    {...{ [START_MARK]: '' }}
                />
                <MenuGuide
                    categories={categories}
                    guide={guide}
                    onOpenIndex={() => setIndexOpen(true)}
                />
                <div className="min-w-0 [grid-area:1/1]">
                    {panels.map(({ categories: own, tone }, index) => (
                        <div
                            className={cn(
                                'relative z-(--panel-order) -mt-(--radius-panel) rounded-b-panel bg-(--menu-color) pt-[calc(var(--radius-panel)+var(--spacing-space-40))] pr-gutter pb-space-45 pl-(--menu-left) text-(--menu-ink) [--menu-ink:var(--color-primary-950)] [--menu-quiet:var(--color-primary-900)] first:mt-0 first:pt-[calc(var(--menu-guide)+26px)] desktop:pt-[calc(var(--radius-panel)+72px)] desktop:pb-22 desktop:first:pt-[calc(var(--menu-guide)+48px)]',
                                TONES[tone],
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
                onChoose={guide.jumpTo}
                onOpenChange={setIndexOpen}
            />
        </div>
    );
}
