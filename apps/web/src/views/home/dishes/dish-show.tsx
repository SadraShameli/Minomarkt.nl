'use client';

import './dish-room.css';

import type { DepositMode } from '@minomarkt/shared/values/order';
import { motion } from 'motion/react';
import { useTranslations } from 'next-intl';
import {
    type ComponentProps,
    type FocusEvent,
    type MouseEvent,
    useEffect,
    useEffectEvent,
    useRef,
    useState,
} from 'react';
import { flushSync } from 'react-dom';

import { hasReducedMotion } from '~/components/motion/reduced';
import type { MotionStyle } from '~/components/motion/timing';
import { StepButtons } from '~/components/page/step-buttons';
import { followFinger, isSwiped } from '~/lib/swipe';
import { cn } from '~/lib/utils';
import type { DishGroup, HomeDish } from '~/views/home/dish-groups';

import { type CategoryChoice, DishCategories } from './dish-categories';
import { DishDots } from './dish-dots';
import { DishSlide } from './dish-slide';
import { keepWithin } from './dish-steps';
import { useDishScroll } from './use-dish-scroll';
import { holdPhoto, letPhotoGo, SlideState } from './use-slide-moves';

const SHIFT = 24;
const PHOTO_PATIENCE = 1000;
const LOAD_BEHIND = 1;
const LOAD_AHEAD = 2;
const CLICK_MS = 60;
const SWIPE_SHARE = 0.6;
const WIDEST_SWIPE = 420;
const TRACKPAD_REACH = 40;
const TRACKPAD_QUIET = 160;

const Axis = { Across: 'across', Down: 'down' } as const;
type Axis = (typeof Axis)[keyof typeof Axis];

interface Slide {
    readonly dish: HomeDish;
    readonly groupKey: string;
    readonly id: string;
}

interface DishShowProps extends Omit<
    ComponentProps<'section'>,
    'children' | 'title'
> {
    readonly depositMode: DepositMode;
    readonly groups: readonly [DishGroup, ...DishGroup[]];
    readonly title: string;
}

function slidesOf({ dishes, key }: DishGroup): Slide[] {
    return dishes.map((dish) => ({
        dish,
        groupKey: key,
        id: `${key}-${dish.id}`,
    }));
}

function shiftOf(axis: Axis, direction: number): string {
    const shift = `${SHIFT * direction}px`;
    return axis === Axis.Across ? `${shift} 0px` : `0px ${shift}`;
}

function wait(duration: number): Promise<void> {
    return new Promise((resolve) => {
        window.setTimeout(resolve, duration);
    });
}

async function whenPictured(image: HTMLImageElement): Promise<void> {
    if (!image.complete) {
        await new Promise((resolve) => {
            image.addEventListener('load', resolve, { once: true });
            image.addEventListener('error', resolve, { once: true });
        });
    }
    await image.decode().catch(() => undefined);
}

function withoutSame(slides: readonly Slide[]): Slide[] {
    return [...new Map(slides.map((slide) => [slide.id, slide])).values()];
}

export function DishShow({
    className,
    depositMode,
    groups,
    title,
    ...props
}: DishShowProps) {
    const t = useTranslations('common.views');
    const [firstGroup] = groups;
    const firstSlide = slidesOf(firstGroup)[0];
    const stage = useRef<HTMLDivElement>(null);
    const track = useRef<HTMLDivElement>(null);
    const runway = useRef<HTMLDivElement>(null);
    const changes = useRef(0);
    const lastDrag = useRef(0);
    const isDragging = useRef(false);
    const [groupKey, setGroupKey] = useState(firstGroup.key);
    const [place, setPlace] = useState(0);
    const [shown, setShown] = useState(firstSlide);
    const [shift, setShift] = useState('');
    const [leaving, setLeaving] = useState<readonly Slide[]>([]);
    const [prepared, setPrepared] = useState<Slide | null>(null);
    const [isTouched, setTouched] = useState(false);

    const group = groups.find(({ key }) => key === groupKey) ?? firstGroup;
    const slides = slidesOf(group);
    const others = withoutSame([
        ...leaving,
        ...(shown ? [shown] : []),
        ...(prepared ? [prepared] : []),
    ]).filter((slide) => slide.groupKey !== groupKey);

    const elementOf = (id: string | undefined): HTMLElement | null =>
        id === undefined
            ? null
            : (track.current?.querySelector<HTMLElement>(
                  `[data-slide="${CSS.escape(id)}"]`,
              ) ?? null);

    const load = (id: string | undefined): HTMLImageElement | null => {
        const image = elementOf(id)?.querySelector('img') ?? null;
        if (image?.loading === 'lazy') {
            image.loading = 'eager';
        }
        return image;
    };

    const change = async (slide: Slide, from: string) => {
        changes.current += 1;
        const number = changes.current;
        setTouched(true);
        const image = load(slide.id);
        await Promise.race([
            image && whenPictured(image),
            wait(PHOTO_PATIENCE),
        ]);
        if (number !== changes.current) {
            return;
        }
        setShift(from);
        setLeaving((before) =>
            hasReducedMotion()
                ? []
                : withoutSame([...before, ...(shown ? [shown] : [])]).filter(
                      ({ id }) => id !== slide.id,
                  ),
        );
        setShown(slide);
    };

    const turn = (wanted: number, axis: Axis = Axis.Down): number => {
        const chosen = keepWithin(wanted, 0, slides.length - 1);
        const slide = slides[chosen];
        if (chosen !== place && slide) {
            setPlace(chosen);
            void change(slide, shiftOf(axis, Math.sign(chosen - place)));
        }
        return chosen;
    };

    const scroll = useDishScroll(runway, firstGroup.dishes.length, turn);

    const show = (wanted: number, axis: Axis = Axis.Down) => {
        scroll.choose(turn(wanted, axis));
    };

    const chooseGroup = ({ direction, isRow, key }: CategoryChoice) => {
        const wanted = groups.find((one) => one.key === key);
        const first = wanted && slidesOf(wanted)[0];
        if (direction === 0) {
            show(0);
        } else if (first) {
            scroll.restart(wanted.dishes.length);
            flushSync(() => {
                setGroupKey(key);
                setPlace(0);
            });
            void change(
                first,
                shiftOf(isRow ? Axis.Across : Axis.Down, direction),
            );
        }
    };

    const showFocused = ({ target }: FocusEvent) => {
        if (!target.matches(':focus-visible')) {
            return;
        }
        const id = target.closest<HTMLElement>('[data-slide]')?.dataset.slide;
        const focused = slides.findIndex((slide) => slide.id === id);
        if (focused !== -1) {
            show(focused);
        }
    };

    const ignoreClickAfterDrag = (event: MouseEvent) => {
        if (event.timeStamp - lastDrag.current < CLICK_MS) {
            event.preventDefault();
            event.stopPropagation();
        }
    };

    const isFree = (target: EventTarget | null): boolean =>
        !(target instanceof Element) ||
        target.closest('[data-dish-categories]') === null;

    const loadNear = useEffectEvent(() => {
        const near = slides.slice(
            Math.max(0, place - LOAD_BEHIND),
            place + LOAD_AHEAD + 1,
        );
        for (const { id } of near) {
            load(id);
        }
    });
    const loadPrepared = useEffectEvent(() => load(prepared?.id));
    const stepAcross = useEffectEvent((direction: number) =>
        show(place + direction, Axis.Across),
    );

    useEffect(() => {
        loadNear();
    }, [groupKey, place]);

    useEffect(() => {
        loadPrepared();
    }, [prepared]);

    useEffect(() => {
        const area = stage.current;
        if (!area) {
            return undefined;
        }
        let pushed = 0;
        let quiet = 0;
        const push = (event: WheelEvent) => {
            const { deltaX, deltaY, target } = event;
            if (Math.abs(deltaX) <= Math.abs(deltaY) || !isFree(target)) {
                return;
            }
            event.preventDefault();
            const before = Math.abs(pushed);
            pushed += deltaX;
            if (before < TRACKPAD_REACH && Math.abs(pushed) >= TRACKPAD_REACH) {
                stepAcross(Math.sign(pushed));
            }
            window.clearTimeout(quiet);
            quiet = window.setTimeout(() => {
                pushed = 0;
            }, TRACKPAD_QUIET);
        };
        area.addEventListener('wheel', push, { passive: false });
        return () => {
            window.clearTimeout(quiet);
            area.removeEventListener('wheel', push);
        };
    }, []);

    const count: MotionStyle = {
        '--dish-count': String(group.dishes.length),
    };
    const stateOf = ({ id }: Slide): SlideState => {
        if (id === shown?.id) {
            return SlideState.Active;
        }
        return leaving.some((slide) => slide.id === id)
            ? SlideState.Leaving
            : SlideState.Hidden;
    };

    return (
        <>
            <section
                className={cn(
                    className,
                    'home-dishes h-[max(var(--layer-height),var(--stage-height)+var(--layer-peek))] min-h-0 overflow-clip bg-primary-200 p-0 desktop:p-0',
                )}
                data-bar-keeps=""
                data-dishes={isTouched ? 'touched' : 'untouched'}
                {...props}
            >
                <motion.div
                    className="relative h-(--stage-height) touch-pan-y touch-pinch-zoom select-none"
                    data-dish-stage=""
                    onClickCapture={ignoreClickAfterDrag}
                    onDragStartCapture={(event) => event.preventDefault()}
                    onPan={(_, { offset }) => {
                        if (isDragging.current) {
                            setLeaving([]);
                            holdPhoto(
                                elementOf(shown?.id),
                                followFinger(offset.x),
                            );
                        }
                    }}
                    onPanEnd={(event, pan) => {
                        if (!isDragging.current) {
                            return;
                        }
                        isDragging.current = false;
                        lastDrag.current = event.timeStamp;
                        const width = Math.min(
                            WIDEST_SWIPE,
                            (stage.current?.offsetWidth ?? 0) * SWIPE_SHARE,
                        );
                        const next = place - Math.sign(pan.offset.x);
                        const steps =
                            event.type !== 'pointercancel' &&
                            isSwiped(pan, width) &&
                            slides[next] !== undefined;
                        if (steps) {
                            show(next, Axis.Across);
                        } else {
                            letPhotoGo(elementOf(shown?.id));
                        }
                    }}
                    onPanStart={({ target }, { offset }) => {
                        isDragging.current =
                            isFree(target) &&
                            Math.abs(offset.x) >= Math.abs(offset.y);
                    }}
                    ref={stage}
                >
                    <h1 className="sr-only">{title}</h1>
                    <DishCategories
                        chosen={groupKey}
                        groups={groups}
                        onChoose={chooseGroup}
                        onPrepare={(key) => {
                            const wanted = groups.find(
                                (one) => one.key === key,
                            );
                            setPrepared(
                                (wanted && slidesOf(wanted)[0]) ?? null,
                            );
                        }}
                    />
                    <div className="pointer-events-none absolute inset-0 grid grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,1fr)] ps-(--copy-left) pt-(--copy-top) noscript:pointer-events-auto noscript:block noscript:p-0 [@media(max-width:900px),(max-height:500px)]:grid-rows-[auto] [@media(max-width:900px),(max-height:500px)]:content-start [@media(min-width:540px)_and_(max-width:900px)_and_(min-aspect-ratio:4/5),(min-width:540px)_and_(max-height:500px)]:grid-rows-[minmax(0,1fr)] [@media(min-width:540px)_and_(max-width:900px)_and_(min-aspect-ratio:4/5),(min-width:540px)_and_(max-height:500px)]:content-stretch [@media(min-width:540px)_and_(max-width:900px)_and_(min-aspect-ratio:4/5),(min-width:540px)_and_(max-height:500px)]:pb-(--bar-room)">
                        <div
                            className="contents noscript:flex noscript:h-full noscript:snap-x noscript:snap-mandatory noscript:overflow-x-auto"
                            onFocusCapture={showFocused}
                            ref={track}
                        >
                            {[...others, ...slides].map((slide) => (
                                <DishSlide
                                    depositMode={depositMode}
                                    dish={slide.dish}
                                    isFirst={slide.id === firstSlide?.id}
                                    isInert={slide.groupKey !== groupKey}
                                    key={slide.id}
                                    onGone={() =>
                                        setLeaving((before) =>
                                            before.filter(
                                                ({ id }) => id !== slide.id,
                                            ),
                                        )
                                    }
                                    shift={shift}
                                    slideId={slide.id}
                                    state={stateOf(slide)}
                                />
                            ))}
                        </div>
                    </div>
                    <StepButtons
                        className="absolute start-(--steps-left) top-(--steps-top) z-3 grid h-(--steps-height) grid-rows-[auto_minmax(0,1fr)_auto] items-center justify-items-center gap-0 [&>[data-slot=button]]:size-(--step-size) [@media(min-width:901px)_and_(min-height:501px)]:start-auto [@media(min-width:901px)_and_(min-height:501px)]:end-gutter [@media(min-width:901px)_and_(min-height:501px)]:top-(--middle) [@media(min-width:901px)_and_(min-height:501px)]:-translate-y-1/2"
                        hasNext={place < slides.length - 1}
                        hasPrevious={place > 0}
                        isVertical
                        names={{
                            next: t('nextDish'),
                            previous: t('previousDish'),
                        }}
                        onNext={() => show(place + 1)}
                        onPrevious={() => show(place - 1)}
                    >
                        <DishDots
                            chosen={place}
                            dishes={group.dishes}
                            onChoose={show}
                            onPrepare={(dot) => load(slides[dot]?.id)}
                        />
                    </StepButtons>
                    <p aria-atomic className="sr-only" aria-live="polite">
                        {t('placeOf', {
                            count: group.dishes.length,
                            name: group.dishes[place]?.name ?? '',
                            place: place + 1,
                        })}
                    </p>
                </motion.div>
            </section>
            <div
                className="hidden h-[calc((var(--dish-count)-0.5)*0.62*100svh)] motion-safe:block noscript:hidden! [@media(min-width:901px)_and_(min-height:501px)]:h-[calc((var(--dish-count)-0.5)*0.58*100svh)]"
                data-dish-runway=""
                ref={runway}
                style={count}
            />
        </>
    );
}
