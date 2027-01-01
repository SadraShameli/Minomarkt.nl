'use client';

import type { DepositMode } from '@minomarkt/shared/values/order';
import { useLocale, useTranslations } from 'next-intl';
import {
    type KeyboardEvent,
    type ReactNode,
    useEffect,
    useRef,
    useState,
} from 'react';

import { Panel, PanelTone } from '~/components/page/panels';
import { StepButtons } from '~/components/page/step-buttons';
import { forwardOf } from '~/lib/i18n/forward';
import { isSideways } from '~/lib/swipe';
import { useInBrowser } from '~/lib/use-in-browser';
import { usePan } from '~/lib/use-pan';
import { useTrackpad } from '~/lib/use-trackpad';
import type { DishGroup } from '~/views/home/dish-groups';

import { DishCounter } from './dish-counter';
import { DishDots } from './dish-dots';
import { DishSlide } from './dish-slide';

const MOUSE = 'mouse';
const READY = 4;
const LEAST_PULL = 50;

interface DishShowProps {
    readonly depositMode: DepositMode;
    readonly drawings: readonly ReactNode[];
    readonly groups: readonly [DishGroup, ...DishGroup[]];
    readonly id: string;
    readonly title: string;
}

export function DishShow({
    depositMode,
    drawings,
    groups,
    id,
    title,
}: DishShowProps) {
    const t = useTranslations('common.views');
    const carousel = useTranslations('common.carousel');
    const forward = forwardOf(useLocale());
    const isInBrowser = useInBrowser();
    const stage = useRef<HTMLDivElement>(null);
    const isPulled = useRef(false);
    const [place, setPlace] = useState(0);
    const [isLoaded, setIsLoaded] = useState(false);
    const [isPointed, setIsPointed] = useState(false);
    const [seen, setSeen] = useState<ReadonlySet<number>>(() => new Set());

    const slides = groups.flatMap((group) =>
        group.dishes.map((dish, order) => ({ dish, group, order })),
    );
    const current = slides[place];
    const group = current?.group ?? groups[0];
    const startOf = (key: string): number =>
        slides.findIndex((slide) => slide.group.key === key);

    const show = (wanted: number): void => {
        if (wanted === place || slides[wanted] === undefined) {
            return;
        }
        setSeen((before) => new Set([...before, place, wanted]));
        setPlace(wanted);
    };

    usePan(stage, {
        onEnd: ({ type }, { offset }) => {
            if (
                type !== 'pointercancel' &&
                isPulled.current &&
                Math.abs(offset.x) >= LEAST_PULL
            ) {
                show(place - Math.sign(offset.x) * forward);
            }
        },
        onMove: (_event, { offset }) => {
            isPulled.current ||= isSideways(offset);
        },
    });

    useTrackpad(stage, { onStep: (step) => show(place + step) });

    const followKeys = (event: KeyboardEvent): void => {
        const { altKey, ctrlKey, key, metaKey, shiftKey } = event;
        const hasHelpKey = altKey || ctrlKey || metaKey || shiftKey;
        if (hasHelpKey || (key !== 'ArrowLeft' && key !== 'ArrowRight')) {
            return;
        }
        event.preventDefault();
        show(place + (key === 'ArrowRight' ? forward : -forward));
    };

    useEffect(() => {
        const load = () => setIsLoaded(true);
        if (document.readyState === 'complete') {
            load();
        }
        window.addEventListener('load', load);

        return () => window.removeEventListener('load', load);
    }, []);

    const isShown = (slide: (typeof slides)[number], order: number) =>
        slide.group === groups[0] ||
        Math.abs(order - place) <= READY ||
        seen.has(order) ||
        (isPointed && slide.order === 0);
    const isWanted = (slide: (typeof slides)[number], order: number) =>
        order === place ||
        seen.has(order) ||
        (isLoaded && Math.abs(order - place) === 1) ||
        (isPointed && slide.order === 0);

    return (
        <Panel
            className="home-dishes overflow-clip rounded-none p-0 shadow-counter first:pt-0 last:pb-0 desktop:first:pt-0"
            id={id}
            onPointerEnter={({ pointerType }) => {
                if (pointerType === MOUSE) {
                    setIsPointed(true);
                }
            }}
            tone={PanelTone.Sand}
        >
            <h1 className="sr-only">{title}</h1>
            <div
                aria-label={t('dishes')}
                aria-roledescription={carousel('label')}
                className="relative touch-pan-y select-none"
                data-dish-stage=""
                onClickCapture={(event) => {
                    if (isPulled.current && event.detail > 0) {
                        event.preventDefault();
                        event.stopPropagation();
                    }
                }}
                onDragStart={(event) => event.preventDefault()}
                onKeyDownCapture={followKeys}
                onPointerDownCapture={() => {
                    isPulled.current = false;
                }}
                ref={stage}
                role="region"
            >
                <ul
                    aria-label={t('dishes')}
                    className="no-scrollbar grid grid-cols-[minmax(0,1fr)] noscript:flex noscript:overflow-x-auto"
                >
                    {slides.map((slide, order) => (
                        <li
                            className="home-dishes-item pointer-events-none relative col-start-1 row-start-1 grid h-(--stage-height) w-full flex-none grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,1fr)] ps-(--copy-left) pt-(--copy-top) [@media(max-width:900px),(max-height:500px)]:grid-rows-[auto] [@media(max-width:900px),(max-height:500px)]:content-start [@media(min-width:540px)_and_(max-width:900px)_and_(min-aspect-ratio:4/5),(min-width:540px)_and_(max-height:500px)]:grid-rows-[minmax(0,1fr)] [@media(min-width:540px)_and_(max-width:900px)_and_(min-aspect-ratio:4/5),(min-width:540px)_and_(max-height:500px)]:content-stretch [@media(min-width:540px)_and_(max-width:900px)_and_(min-aspect-ratio:4/5),(min-width:540px)_and_(max-height:500px)]:pb-(--bar-room)"
                            data-current={order === place ? '' : undefined}
                            inert={isInBrowser && order !== place}
                            key={`${slide.group.key}-${slide.dish.id}`}
                        >
                            {isShown(slide, order) && (
                                <DishSlide
                                    depositMode={depositMode}
                                    dish={slide.dish}
                                    isCurrent={order === place}
                                    isFirst={order === 0}
                                    isHeld={!isWanted(slide, order)}
                                    place={order + 1}
                                />
                            )}
                        </li>
                    ))}
                </ul>
                <StepButtons
                    className="pointer-events-none absolute start-(--steps-left) top-(--photo-top) z-3 grid h-(--steps-height) w-(--steps-width) grid-cols-[auto_minmax(0,1fr)_auto] grid-rows-[var(--photo-height)_minmax(0,1fr)] items-center justify-items-center gap-0 *:pointer-events-auto [&>[data-slot=button]]:size-(--step-size) [&>[data-slot=button]:last-child]:col-start-3 [&>[data-slot=button]:last-child]:row-start-1"
                    hasNext={place < slides.length - 1}
                    hasPrevious={place > 0}
                    names={{
                        next: t('nextDish'),
                        previous: t('previousDish'),
                    }}
                    onNext={() => show(place + 1)}
                    onPrevious={() => show(place - 1)}
                >
                    <DishDots
                        chosen={current?.order ?? 0}
                        dishes={group.dishes}
                        onChoose={(dot) => show(startOf(group.key) + dot)}
                    />
                </StepButtons>
                <p aria-atomic className="sr-only" aria-live="polite">
                    {t('placeOf', {
                        count: group.dishes.length,
                        name: current?.dish.name ?? '',
                        place: (current?.order ?? 0) + 1,
                    })}
                </p>
            </div>
            <DishCounter
                chosen={group.key}
                drawings={drawings}
                groups={groups}
                onChoose={(key) => show(startOf(key))}
                onNear={() => setIsPointed(true)}
            />
        </Panel>
    );
}
