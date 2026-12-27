'use client';

import { ChevronDown } from 'lucide-react';
import { motion } from 'motion/react';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';

import { EntranceEffect, play } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import {
    hasReducedMotion,
    useReducedMotion,
} from '~/components/motion/reduced';
import { Easing } from '~/components/motion/timing';
import {
    Collapsible,
    CollapsibleContent,
    CollapsibleTrigger,
} from '~/components/ui/collapsible';
import { pixelsOf } from '~/lib/pixels-of';
import { cn } from '~/lib/utils';

import type { ReadingSection } from './headings';

const READING_LINE = 200;
const READING_SHARE = 0.3;
const LAST_SEEN = 120;
const LEAVING_MARGIN = 4;
const LIST_MARGIN = 14;
const LONGEST_LANDING_MS = 1500;
const GLIDE_SECONDS = 0.4;
const CORNER = 18;

interface Reading {
    readonly activeId: string;
    readonly isLeaving: boolean;
}

export interface ReadingPlace {
    readonly left: number;
    readonly screen: number;
    readonly tops: readonly number[];
}

export function passedSection({ left, screen, tops }: ReadingPlace): number {
    const line = Math.max(READING_LINE, screen * READING_SHARE);
    const last = tops.at(-1) ?? 0;
    const reach = line + Math.max(0, last - left + 1 - line - left);
    return Math.max(
        0,
        tops.findLastIndex((top) => top < reach),
    );
}

function titleAt(id: string): Element | null {
    const place = document.querySelector(`#${CSS.escape(id)}`);
    return place?.querySelector('h2') ?? place;
}

function restingTop(contents: HTMLElement): number {
    return pixelsOf(getComputedStyle(contents).top);
}

function scrollBeforeLeaving(contents: HTMLElement): number {
    const resting = restingTop(contents);
    const around = contents.parentElement;
    return around === null || Number.isNaN(resting)
        ? Infinity
        : around.getBoundingClientRect().bottom -
              resting -
              contents.offsetHeight;
}

function readPlace(
    contents: HTMLElement,
    sections: readonly ReadingSection[],
): Reading {
    const screen = window.innerHeight;
    const places = sections.flatMap(({ id }) => {
        const top = titleAt(id)?.getBoundingClientRect().top;
        return top === undefined ? [] : [{ id, top }];
    });
    const tops = places.map(({ top }) => top);
    const left = Math.min(
        document.documentElement.scrollHeight - screen - window.scrollY,
        scrollBeforeLeaving(contents) - LAST_SEEN,
    );
    const resting = restingTop(contents);
    return {
        activeId: places[passedSection({ left, screen, tops })]?.id ?? '',
        isLeaving:
            contents.getBoundingClientRect().top < resting - LEAVING_MARGIN,
    };
}

function keepInView(contents: HTMLElement, link: Element): void {
    const list = contents.getBoundingClientRect();
    const { bottom, top } = link.getBoundingClientRect();
    const above = top - LIST_MARGIN - list.top;
    const below = bottom + LIST_MARGIN - list.bottom;
    if (above < 0) {
        contents.scrollTop += above;
    } else if (below > 0) {
        contents.scrollTop += below;
    }
}

function enterAgain(title: Element | null): void {
    if (title && !hasReducedMotion()) {
        play(title, [{ opacity: 0, transform: 'translateY(30px)' }, {}], {
            delay: 0,
            duration: 750,
        });
    }
}

export function Contents({
    sections,
}: {
    readonly sections: readonly ReadingSection[];
}) {
    const title = useTranslations('common.views')('contents');
    const contents = useRef<HTMLElement>(null);
    const chosen = useRef<string | null>(null);
    const landing = useRef(0);
    const isStill = useReducedMotion();
    const [isOpen, setIsOpen] = useState(false);
    const [{ activeId, isLeaving }, setReading] = useState<Reading>({
        activeId: sections[0]?.id ?? '',
        isLeaving: false,
    });

    useEffect(() => {
        const follow = (): void => {
            if (contents.current === null) {
                return;
            }
            if (landing.current === 0) {
                chosen.current = null;
            }
            const place = readPlace(contents.current, sections);
            const next = {
                ...place,
                activeId: chosen.current ?? place.activeId,
            };
            setReading((current) =>
                current.activeId === next.activeId &&
                current.isLeaving === next.isLeaving
                    ? current
                    : next,
            );
        };
        const land = (): void => {
            if (landing.current === 0) {
                return;
            }
            window.clearTimeout(landing.current);
            landing.current = 0;
            if (chosen.current !== null) {
                enterAgain(titleAt(chosen.current));
            }
        };
        follow();
        window.addEventListener('scroll', follow, { passive: true });
        window.addEventListener('resize', follow);
        window.addEventListener('scrollend', land);
        return () => {
            window.removeEventListener('scroll', follow);
            window.removeEventListener('resize', follow);
            window.removeEventListener('scrollend', land);
            window.clearTimeout(landing.current);
            landing.current = 0;
        };
    }, [sections]);

    useEffect(() => {
        const link = contents.current?.querySelector('[aria-current]');
        if (contents.current && link) {
            keepInView(contents.current, link);
        }
    }, [activeId]);

    if (sections.length === 0) {
        return null;
    }

    const choose = (id: string): void => {
        setIsOpen(false);
        chosen.current = id;
        window.clearTimeout(landing.current);
        landing.current = window.setTimeout(() => {
            landing.current = 0;
        }, LONGEST_LANDING_MS);
        setReading((current) => ({ ...current, activeId: id }));
    };

    return (
        <Enter
            className={cn(
                'rounded-[23px] bg-primary-100 px-2 desktop:sticky desktop:top-[120px] desktop:order-1 desktop:max-h-[calc(100dvh-240px)] desktop:self-start desktop:overflow-x-hidden desktop:overflow-y-auto desktop:rounded-[32px] desktop:px-3 desktop:pt-5.5 desktop:pb-3.5 desktop:transition-[opacity,visibility] print:hidden low:max-h-[calc(100dvh-208px)] low:pt-4 low:pb-2.5',
                isLeaving && 'desktop:invisible desktop:opacity-0',
            )}
            effect={EntranceEffect.Contents}
            ref={contents}
            render={<aside />}
        >
            <Collapsible onOpenChange={setIsOpen} open={isOpen}>
                <p className="p-3 text-20-22 leading-[1.45] font-extrabold tracking-[-0.02em] max-desktop:not-noscript:hidden desktop:px-4 desktop:pt-0 desktop:pb-2.5 low:pb-1">
                    {title}
                </p>
                <CollapsibleTrigger className="flex min-h-13 w-full items-center justify-between px-3 text-start text-20-22 leading-[1.45] font-extrabold tracking-[-0.02em] desktop:hidden [&>svg]:size-size-20-22 [&>svg]:flex-none [&>svg]:transition-[rotate] [&>svg]:duration-250 aria-expanded:[&>svg]:rotate-180 motion-reduce:[&>svg]:transition-none">
                    {title}
                    <ChevronDown />
                </CollapsibleTrigger>
                <CollapsibleContent className="desktop:block! desktop:h-auto! desktop:overflow-visible desktop:[content-visibility:visible]!">
                    <motion.nav
                        aria-label={title}
                        className="relative pb-2 desktop:z-0 desktop:pb-0"
                        layoutRoot
                    >
                        <ul className="grid gap-1">
                            {sections.map(({ id, title: name }) => (
                                <li key={id}>
                                    <a
                                        aria-current={
                                            id === activeId ? 'true' : undefined
                                        }
                                        className="relative flex min-h-touch items-center rounded-corner-16-18 px-3 py-2 text-16-17 leading-tight font-medium text-balance transition-colors hover:bg-primary-200 focus-visible:-outline-offset-3 desktop:px-4 desktop:aria-[current]:bg-transparent desktop:aria-[current]:text-white desktop:aria-[current]:focus-visible:outline-primary-300 low:min-h-9 low:py-1 low:text-[16px] low:leading-[1.2] lowest:min-h-7.5 lowest:py-0.75 lowest:text-[15px] lowest:leading-[1.15]"
                                        href={`#${id}`}
                                        onClick={() => choose(id)}
                                    >
                                        {id === activeId && (
                                            <motion.span
                                                aria-hidden
                                                className="pointer-events-none absolute inset-0 -z-1 bg-primary-950 max-desktop:hidden"
                                                layoutId="contents-marker"
                                                style={{ borderRadius: CORNER }}
                                                transition={{
                                                    duration: isStill
                                                        ? 0
                                                        : GLIDE_SECONDS,
                                                    ease: Easing.Soft,
                                                }}
                                            />
                                        )}
                                        {name}
                                    </a>
                                </li>
                            ))}
                        </ul>
                    </motion.nav>
                </CollapsibleContent>
            </Collapsible>
        </Enter>
    );
}
