'use client';

import { motion, type PanInfo } from 'motion/react';
import { useRef, useState } from 'react';

import { EntranceEffect, play } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { hasReducedMotion } from '~/components/motion/reduced';
import { SplitTitle } from '~/components/motion/split-title';
import { Easing } from '~/components/motion/timing';
import { ArrowLink, type PageLink } from '~/components/page/arrow-link';
import { StepButtons } from '~/components/page/step-buttons';
import { Photo } from '~/components/photo/photo';
import { useIsMobile } from '~/lib/use-mobile';
import { unbroken } from '~/lib/unbroken';
import { cn } from '~/lib/utils';

import type { ShownQuote } from './quotes-of';

const NAMES = {
    next: 'Volgende beoordeling',
    previous: 'Vorige beoordeling',
};

const SWIPE = {
    enoughOfWidth: 0.2,
    fast: 450,
    most: 24,
    softness: 90,
} as const;

const PHOTO_SHAPE = 1.5;
const PHOTO_SIZES = '(max-width: 50em) 156px, min(40vw - 54px, 518px)';

const ITEM =
    'grid grid-cols-[minmax(0,1fr)_var(--spacing-size-104)] items-center gap-x-[11px] gap-y-[9px] border-b-2 border-primary-300 py-4 last:border-0 desktop:col-start-1 desktop:row-start-1 desktop:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] desktop:grid-rows-[1fr_auto_auto_1fr] desktop:gap-x-16 desktop:gap-y-0 desktop:border-0 desktop:py-0 desktop:transition-[opacity,visibility] desktop:duration-350 noscript:visible! noscript:row-auto! noscript:opacity-100! noscript:not-first:mt-space-48';

const FOLLOWS_FINGER =
    'translate-x-(--review-drag,0px) transition-[translate] duration-300 ease-soft in-data-dragged:transition-none';

const PHOTO =
    'relative col-start-2 row-start-2 size-[90px] overflow-clip rounded-[19px] [--framed-photo:clamp(190px,min(31vw,100svh-440px),440px)] desktop:row-span-full desktop:h-(--framed-photo) desktop:w-[min(100%,var(--framed-photo)*1.5)] desktop:self-center desktop:justify-self-end desktop:rounded-[44px]';

function followFinger(distance: number): number {
    return (
        Math.sign(distance) *
        SWIPE.most *
        (1 - Math.exp(-Math.abs(distance) / SWIPE.softness))
    );
}

function isSwiped({ offset, velocity }: PanInfo, width: number): boolean {
    return (
        Math.abs(offset.x) > width * SWIPE.enoughOfWidth ||
        (Math.abs(velocity.x) > SWIPE.fast &&
            Math.sign(velocity.x) === Math.sign(offset.x))
    );
}

function moveIn(item: Element | undefined): void {
    if (!item || hasReducedMotion()) {
        return;
    }
    const [quote, author, photo] = ['quote', 'author', 'photo'].map((part) =>
        item.querySelector(`[data-review="${part}"]`),
    );
    if (quote) {
        play(quote, [{ opacity: 0, transform: 'translateY(32px)' }, {}], {
            delay: 0,
            duration: 750,
        });
    }
    if (author) {
        play(author, [{ opacity: 0 }, {}], { delay: 400, duration: 600 });
    }
    if (photo) {
        const corner = `round ${getComputedStyle(photo).borderRadius}`;
        play(
            photo,
            [
                { clipPath: `inset(0 0 0 100% ${corner})` },
                { clipPath: `inset(0 0 0 0 ${corner})` },
            ],
            { delay: 0, duration: 1000, easing: Easing.Shutter },
        );
    }
}

function Quote({
    isLoaded,
    isShown,
    quote: { name, photo, role, text },
}: {
    readonly isLoaded: boolean;
    readonly isShown: boolean;
    readonly quote: ShownQuote;
}) {
    return (
        <li
            className={cn(ITEM, !isShown && 'desktop:invisible desktop:opacity-0')}
        >
            <blockquote
                className={cn(
                    'col-span-2 text-[20px] leading-[1.2] font-bold tracking-[-0.01em] desktop:col-span-1 desktop:row-start-2 desktop:text-[clamp(28px,3.1vw,46px)] desktop:leading-[1.12] desktop:tracking-[-0.02em] low:text-[clamp(22px,min(3.1vw,4.2svh),34px)]',
                    FOLLOWS_FINGER,
                )}
                data-review="quote"
            >
                {unbroken(text)}
            </blockquote>
            <p
                className={cn(
                    'row-start-2 text-[16px] desktop:row-start-3 desktop:mt-6 desktop:text-[19px] low:mt-3.5 low:text-[17px]',
                    FOLLOWS_FINGER,
                )}
                data-review="author"
            >
                <cite className="font-extrabold">{name}</cite>
                {role && `, ${role}`}
            </p>
            {photo && (
                <div
                    className={cn(PHOTO, !isLoaded && 'desktop:hidden')}
                    data-review="photo"
                >
                    <Photo
                        boxShape={PHOTO_SHAPE}
                        photo={photo}
                        sizes={PHOTO_SIZES}
                    />
                </div>
            )}
        </li>
    );
}

export interface ReviewSliderProps {
    readonly googleUrl: string;
    readonly link: PageLink | null;
    readonly quotes: readonly ShownQuote[];
    readonly title: string;
}

export function ReviewSlider({
    googleUrl,
    link,
    quotes,
    title,
}: ReviewSliderProps) {
    const list = useRef<HTMLUListElement>(null);
    const isPhone = useIsMobile();
    const [current, setCurrent] = useState(0);
    const [furthest, setFurthest] = useState(0);
    const [drag, setDrag] = useState<number | null>(null);
    const hasSteps = quotes.length > 1;

    const show = (place: number) => {
        if (place < 0 || place >= quotes.length) {
            return;
        }
        setCurrent(place);
        setFurthest(Math.max(furthest, place));
        moveIn(list.current?.children[place]);
    };
    const follows = ({ pointerType }: PointerEvent) =>
        hasSteps && !isPhone && pointerType !== 'mouse';

    return (
        <div className="relative">
            <div className="flex items-center justify-between gap-4 large-text:flex-wrap desktop:gap-space-32">
                {title && (
                    <SplitTitle className="min-w-0 text-[clamp(32px,8.9vw,47px)] leading-[0.88] font-extrabold tracking-[-0.03em] text-balance large-text:flex-[1_0_100%] large-text:text-[min(32px,14vw)] desktop:text-[clamp(40px,5vw,72px)]">
                        {unbroken(title)}
                    </SplitTitle>
                )}
                {hasSteps && (
                    <StepButtons
                        className="ml-auto max-desktop:hidden"
                        hasNext={current < quotes.length - 1}
                        hasPrevious={current > 0}
                        names={NAMES}
                        onNext={() => show(current + 1)}
                        onPrevious={() => show(current - 1)}
                    />
                )}
            </div>
            <Enter
                className="mt-2 grid touch-pan-y touch-pinch-zoom grid-cols-[minmax(0,1fr)] desktop:mt-10 low:mt-5"
                effect={EntranceEffect.Rise}
                ref={list}
                render={
                    <motion.ul
                        aria-live="polite"
                        data-dragged={drag === null ? undefined : ''}
                        onPan={(event, { offset }) => {
                            if (follows(event)) {
                                setDrag(followFinger(offset.x));
                            }
                        }}
                        onPanEnd={(event, pan) => {
                            setDrag(null);
                            if (
                                follows(event) &&
                                event.type !== 'pointercancel' &&
                                isSwiped(pan, list.current?.offsetWidth ?? 0)
                            ) {
                                show(current - Math.sign(pan.offset.x));
                            }
                        }}
                        style={{ '--review-drag': `${drag ?? 0}px` }}
                    />
                }
            >
                {quotes.map((quote, place) => (
                    <Quote
                        isLoaded={place <= furthest + 1}
                        isShown={place === current}
                        key={quote.id}
                        quote={quote}
                    />
                ))}
            </Enter>
            {(link !== null || googleUrl !== '') && (
                <div className="mt-3.5 flex flex-wrap items-center gap-x-space-28 gap-y-space-16 desktop:mt-8 low:mt-2">
                    {link && <ArrowLink link={link} />}
                    {googleUrl !== '' && (
                        <ArrowLink
                            link={{
                                opensNewTab: true,
                                title: 'Beoordeel ons op Google',
                                url: googleUrl,
                            }}
                        />
                    )}
                </div>
            )}
        </div>
    );
}
