'use client';

import type { DepositMode } from '@minomarkt/shared/values/order';
import { useLocale, useTranslations } from 'next-intl';
import {
    type ReactNode,
    useEffect,
    useEffectEvent,
    useRef,
    useState,
} from 'react';
import { flushSync } from 'react-dom';

import { hasReducedMotion } from '~/components/motion/reduced';
import { useTrackpad } from '~/components/page/moving-row';
import { Panel, PanelTone } from '~/components/page/panels';
import { PLAIN_CARD } from '~/components/page/plain-card';
import { StepButtons } from '~/components/page/step-buttons';
import {
    Carousel,
    type CarouselApi,
    CarouselContent,
    CarouselItem,
} from '~/components/ui/carousel';
import { forwardOf } from '~/lib/i18n/forward';
import { useInBrowser } from '~/lib/use-in-browser';
import type { DishGroup } from '~/views/home/dish-groups';

import { DishCounter } from './dish-counter';
import { DishDots } from './dish-dots';
import { pilePlace } from './dish-pile';
import { DishSlide } from './dish-slide';

const READY = 4;
const IN_SIGHT = 2;
const PILE = 3;
const FARTHEST = 2.5;
const ENOUGH = 0.08;
const AT_REST = 0.02;
const CALM = { duration: 25 } as const;

function pileStyle(
    away: number,
    isBack = false,
): Record<`--${string}`, string> {
    const isClose = Math.abs(away) < FARTHEST;
    const { height, pose, shown } = pilePlace(
        isClose ? away : Math.sign(away) * FARTHEST,
        isBack,
    );

    return {
        '--away': String(isClose ? away : 0),
        '--far': String(isClose ? Math.min(1, Math.abs(away)) : 0),
        '--pile-height': String(height),
        '--pile-pose': String(pose),
        '--pile-shown': String(shown),
    };
}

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
    const forward = forwardOf(useLocale());
    const isInBrowser = useInBrowser();
    const [api, setApi] = useState<CarouselApi>();
    const [place, setPlace] = useState(0);
    const [reach, setReach] = useState(0);
    const [seen, setSeen] = useState<ReadonlySet<number>>(() => new Set());
    const moved = useRef<HTMLElement[]>([]);
    const isBack = useRef(false);
    const lastLocation = useRef(0);
    const lastStep = useRef<null | number>(null);
    const grabbed = useRef({ location: 0, place: 0 });
    useTrackpad(api);

    const slides = groups.flatMap((group) =>
        group.dishes.map((dish, order) => ({ dish, group, order })),
    );
    const current = slides[place];
    const group = current?.group ?? groups[0];
    const startOf = (key: string): number =>
        slides.findIndex((slide) => slide.group.key === key);

    const stand = (wanted: number): void => {
        setSeen((before) => new Set([...before, place, wanted]));
        setPlace(wanted);
    };

    const putBack = (): void => {
        for (const slide of moved.current) {
            slide.style.removeProperty('translate');
            slide.style.removeProperty('visibility');
        }
        moved.current = [];
    };

    const draw = (): void => {
        if (!api) {
            return;
        }
        const { offsetLocation, scrollSnaps, target } = api.internalEngine();
        const width = api.slideNodes()[0]?.offsetWidth ?? 1;
        const location = offsetLocation.get();
        const progress = ((scrollSnaps[0] ?? 0) - location) / width;
        const step = Math.floor(progress);
        const isAtRest = Math.abs(progress - Math.round(progress)) < AT_REST;
        const ahead = target.get() - location;
        const walked = location - lastLocation.current;
        const direction = Math.abs(ahead) > 1 ? ahead : walked;
        if (isAtRest) {
            lastStep.current = null;
        }
        if (Math.abs(direction) > 1) {
            if (step !== lastStep.current) {
                isBack.current = direction > 0;
                lastStep.current = isAtRest ? null : step;
            }
            lastLocation.current = location;
        }
        const [from] = moved.current;
        for (const [order, slide] of api.slideNodes().entries()) {
            const shift = slide === from ? Number(slide.dataset.shift) : 0;
            const snap = (scrollSnaps[order] ?? 0) - shift * width;
            const away = (location - snap) / width;
            slide.toggleAttribute('data-far', Math.abs(away) >= FARTHEST);
            for (const [name, value] of Object.entries(
                pileStyle(away, isBack.current),
            )) {
                slide.style.setProperty(name, value);
            }
        }
    };

    const chooseGroup = (key: string): void => {
        const wanted = startOf(key);
        if (!api || wanted === place) {
            return;
        }
        const side = Math.sign(wanted - place);
        const engine = api.internalEngine();
        const rest =
            engine.offsetLocation.get() - (engine.scrollSnaps[place] ?? 0);
        const nodes = api.slideNodes();
        const old = nodes[place];
        const beside = nodes[wanted - side];
        putBack();
        flushSync(() => stand(wanted));
        if (hasReducedMotion() || !old || !beside) {
            api.scrollTo(wanted, true);
            return;
        }
        const shift = wanted - side - place;
        if (beside !== old) {
            beside.style.visibility = 'hidden';
        }
        old.dataset.shift = String(shift);
        old.style.translate = `${shift * forward * 100}% 0`;
        moved.current = [old, beside];
        const from = (engine.scrollSnaps[wanted - side] ?? 0) + rest;
        for (const point of [
            engine.location,
            engine.offsetLocation,
            engine.previousLocation,
        ]) {
            point.set(from);
        }
        engine.translate.to(from);
        api.scrollTo(wanted);
        draw();
    };

    const follow = useEffectEvent(() => {
        if (!api || api.selectedScrollSnap() === place) {
            return;
        }
        putBack();
        stand(api.selectedScrollSnap());
    });
    const grab = useEffectEvent(() => {
        if (api) {
            const location = api.internalEngine().location.get();
            grabbed.current = { location, place };
        }
    });
    const letGo = useEffectEvent(() => {
        const { location, place: from } = grabbed.current;
        const slide = api?.slideNodes()[from];
        if (!api || !slide) {
            return;
        }
        const engine = api.internalEngine();
        const pulled = (engine.location.get() - location) / slide.offsetWidth;
        const wasMoving =
            Math.abs(location - (engine.scrollSnaps[from] ?? 0)) > 1;
        if (Math.abs(pulled) > ENOUGH) {
            api.scrollTo(from - Math.sign(pulled), hasReducedMotion());
        } else if (wasMoving) {
            api.scrollTo(from, hasReducedMotion());
        }
    });
    const paint = useEffectEvent(draw);
    const rest = useEffectEvent(putBack);
    useEffect(() => {
        const select = () => {
            follow();
            paint();
        };
        const scroll = () => paint();
        const settle = () => {
            isBack.current = false;
            paint();
        };
        const begin = () => {
            rest();
            paint();
        };
        const pointerDown = () => grab();
        const pointerUp = () => letGo();
        paint();
        api?.on('pointerDown', pointerDown);
        api?.on('pointerUp', pointerUp);
        api?.on('select', select);
        api?.on('scroll', scroll);
        api?.on('settle', settle);
        api?.on('reInit', begin);
        return () => {
            api?.off('pointerDown', pointerDown);
            api?.off('pointerUp', pointerUp);
            api?.off('select', select);
            api?.off('scroll', scroll);
            api?.off('settle', settle);
            api?.off('reInit', begin);
        };
    }, [api]);

    useEffect(() => {
        const loadFirsts = () => setReach((before) => Math.max(before, 1));
        if (document.readyState === 'complete') {
            loadFirsts();
        }
        window.addEventListener('load', loadFirsts);

        return () => window.removeEventListener('load', loadFirsts);
    }, []);

    const isShown = (slide: (typeof slides)[number], order: number) =>
        slide.group === groups[0] ||
        Math.abs(order - place) <= READY ||
        seen.has(order) ||
        slide.order < reach;

    return (
        <Panel
            className="home-dishes overflow-clip rounded-none p-0 shadow-counter first:pt-0 last:pb-0 desktop:first:pt-0"
            id={id}
            onPointerEnter={() => setReach(PILE)}
            tone={PanelTone.Sand}
        >
            <h1 className="sr-only">{title}</h1>
            <Carousel
                aria-label={t('dishes')}
                className="touch-pan-y select-none"
                data-dish-stage=""
                opts={CALM}
                setApi={setApi}
            >
                <CarouselContent
                    className="gap-0 desktop:gap-0"
                    render={<ul aria-label={t('dishes')} />}
                >
                    {slides.map((slide, order) => (
                        <CarouselItem
                            {...PLAIN_CARD}
                            className="home-dishes-item pointer-events-none relative grid h-(--stage-height) w-full grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,1fr)] ps-(--copy-left) pt-(--copy-top) [@media(max-width:900px),(max-height:500px)]:grid-rows-[auto] [@media(max-width:900px),(max-height:500px)]:content-start [@media(min-width:540px)_and_(max-width:900px)_and_(min-aspect-ratio:4/5),(min-width:540px)_and_(max-height:500px)]:grid-rows-[minmax(0,1fr)] [@media(min-width:540px)_and_(max-width:900px)_and_(min-aspect-ratio:4/5),(min-width:540px)_and_(max-height:500px)]:content-stretch [@media(min-width:540px)_and_(max-width:900px)_and_(min-aspect-ratio:4/5),(min-width:540px)_and_(max-height:500px)]:pb-(--bar-room)"
                            data-far={order < FARTHEST ? undefined : ''}
                            data-current={order === place ? '' : undefined}
                            inert={isInBrowser && order !== place}
                            key={`${slide.group.key}-${slide.dish.id}`}
                            render={<li />}
                            style={pileStyle(order)}
                        >
                            {isShown(slide, order) && (
                                <DishSlide
                                    depositMode={depositMode}
                                    dish={slide.dish}
                                    isEarly={
                                        Math.abs(order - place) <=
                                            (reach === 0 ? IN_SIGHT : READY) ||
                                        slide.order < reach
                                    }
                                    isFirst={order === 0}
                                    isSmall={reach === 0 && order !== place}
                                />
                            )}
                        </CarouselItem>
                    ))}
                </CarouselContent>
                <StepButtons
                    className="pointer-events-none absolute start-(--steps-left) top-(--photo-top) z-3 grid h-(--steps-height) w-(--steps-width) grid-cols-[auto_minmax(0,1fr)_auto] grid-rows-[var(--photo-height)_minmax(0,1fr)] items-center justify-items-center gap-0 *:pointer-events-auto [&>[data-slot=button]]:size-(--step-size) [&>[data-slot=button]:last-child]:col-start-3 [&>[data-slot=button]:last-child]:row-start-1"
                    hasNext={place < slides.length - 1}
                    hasPrevious={place > 0}
                    names={{
                        next: t('nextDish'),
                        previous: t('previousDish'),
                    }}
                    onNext={() => api?.scrollNext(hasReducedMotion())}
                    onPrevious={() => api?.scrollPrev(hasReducedMotion())}
                >
                    <DishDots
                        chosen={current?.order ?? 0}
                        dishes={group.dishes}
                        onChoose={(dot) =>
                            api?.scrollTo(
                                startOf(group.key) + dot,
                                hasReducedMotion(),
                            )
                        }
                        onPrepare={() => setReach(PILE)}
                    />
                </StepButtons>
                <p aria-atomic className="sr-only" aria-live="polite">
                    {t('placeOf', {
                        count: group.dishes.length,
                        name: current?.dish.name ?? '',
                        place: (current?.order ?? 0) + 1,
                    })}
                </p>
            </Carousel>
            <DishCounter
                chosen={group.key}
                drawings={drawings}
                groups={groups}
                onChoose={chooseGroup}
                onNear={() => setReach(PILE)}
            />
        </Panel>
    );
}
