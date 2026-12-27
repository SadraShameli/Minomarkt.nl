'use client';

import './missing.css';

import { useTranslations } from 'next-intl';
import {
    type ComponentType,
    type CSSProperties,
    type MouseEvent,
    type PointerEvent,
    useEffect,
    useEffectEvent,
    useLayoutEffect,
    useRef,
    useState,
} from 'react';

import type { DrawingProps } from '~/components/drawings/drawing';
import { MissingPizza } from '~/components/drawings/missing-pizza';
import { hasReducedMotion } from '~/components/motion/reduced';
import type { MotionStyle } from '~/components/motion/timing';
import { Button } from '~/components/ui/button';
import { cn } from '~/lib/utils';

import { Crumbs } from './crumbs';
import {
    ALL_SLICES,
    nearestSlice,
    SLICE_COUNT,
    sliceMask,
    slicePoint,
    sliceShift,
} from './slices';

type Picture = ComponentType<DrawingProps>;

interface Dish {
    readonly load: () => Promise<Picture>;
    readonly name: string;
}

const DISHES: readonly [Dish, ...Dish[]] = [
    { load: () => Promise.resolve(MissingPizza), name: 'pizza' },
    {
        load: async () =>
            (await import('~/components/drawings/missing-turkish-pizza'))
                .MissingTurkishPizza,
        name: 'turkish',
    },
    {
        load: async () =>
            (await import('~/components/drawings/missing-baklava'))
                .MissingBaklava,
        name: 'baklava',
    },
];

const LooseState = {
    Flying: 'flying',
    Lifted: 'lifted',
    Returning: 'returning',
} as const;
type LooseState = (typeof LooseState)[keyof typeof LooseState];

interface Served {
    readonly Picture: Picture;
    readonly place: number;
    readonly servings: number;
}

const LIFT = 0.05;
const TAKE = 0.34;
const CRUMBS_FROM = 0.3;
const TAKE_MS = 520;
const RETURN_MS = 260;
const WAVE_DELAY_MS = 400;
const WAVE_STEP_MS = 110;
const REST = '0% 0%';

const FILLS = 'absolute inset-0 block size-full';
const DIGIT =
    'w-[0.5964em] text-center leading-(--missing-dish) motion-safe:animate-[entrance-title_0.8s_var(--ease-soft)_backwards]';

function pause(duration: number): Promise<void> {
    return new Promise((resolve) => {
        window.setTimeout(resolve, duration);
    });
}

function LooseSlice({
    onGone,
    Picture,
    slice,
    state,
}: {
    readonly onGone: () => void;
    readonly Picture: Picture;
    readonly slice: number;
    readonly state: LooseState;
}) {
    const element = useRef<HTMLSpanElement>(null);
    const finish = useEffectEvent(onGone);

    useLayoutEffect(() => {
        const part = element.current;
        if (!part) {
            return;
        }
        const from = getComputedStyle(part).translate;
        const start = from === 'none' ? REST : from;
        const isFlying = state === LooseState.Flying;
        const to =
            state === LooseState.Returning
                ? REST
                : sliceShift(slice, isFlying ? TAKE : LIFT);
        for (const running of part.getAnimations()) {
            running.cancel();
        }
        part.style.translate = to;
        const move = part.animate(
            isFlying
                ? {
                      opacity: [1, 1, 0],
                      scale: [1, 1.06],
                      translate: [start, to],
                  }
                : { translate: [start, to] },
            {
                duration: isFlying ? TAKE_MS : RETURN_MS,
                easing: 'cubic-bezier(0.3, 0.6, 0.3, 1)',
                fill: isFlying ? 'forwards' : 'none',
            },
        );
        if (state !== LooseState.Lifted) {
            move.addEventListener('finish', () => finish());
        }
    }, [slice, state]);

    return (
        <span
            className={cn(
                FILLS,
                'pointer-events-none [mask-image:var(--slice)]',
            )}
            ref={element}
            style={{ '--slice': sliceMask([slice]) } as CSSProperties}
        >
            <Picture className="size-full" />
        </span>
    );
}

function Digit({
    isLast = false,
    servings,
}: {
    readonly isLast?: boolean;
    readonly servings: number;
}) {
    return (
        <span
            aria-hidden
            className={cn(DIGIT, isLast && '[animation-delay:0.1s]')}
        >
            <span
                className={cn(
                    'block origin-[50%_88%]',
                    isLast
                        ? '[--digit-lean:-8deg] motion-safe:animate-[missing-digit-lean_1.2s_ease-in-out_0.45s]'
                        : '[--digit-lean:-4deg] motion-safe:animate-[missing-digit-lean_1.5s_ease-in-out_0.8s]',
                )}
                key={servings}
            >
                4
            </span>
        </span>
    );
}

export function SlicedDish() {
    const t = useTranslations('common.views');
    const button = useRef<HTMLButtonElement>(null);
    const roller = useRef<HTMLSpanElement>(null);
    const isTouched = useRef(false);
    const isServing = useRef(false);
    const crumbCount = useRef(0);
    const [served, setServed] = useState<Served>({
        Picture: MissingPizza,
        place: 0,
        servings: 0,
    });
    const [left, setLeft] = useState(ALL_SLICES);
    const [loose, setLoose] = useState<ReadonlyMap<number, LooseState>>(
        new Map(),
    );
    const [crumbs, setCrumbs] = useState<
        readonly { readonly id: number; readonly slice: number }[]
    >([]);
    const [status, setStatus] = useState('');

    const { Picture, place, servings } = served;
    const { name } = DISHES[place] ?? DISHES[0];
    const next = (place + 1) % DISHES.length;
    const fixed = left.filter((slice) => !loose.has(slice));

    const isBusy = (): boolean =>
        isServing.current || (roller.current?.getAnimations().length ?? 0) > 0;

    const lift = (slice: number) => {
        setLoose((before) => {
            const after = new Map(before);
            for (const [other, state] of before) {
                if (other !== slice && state === LooseState.Lifted) {
                    after.set(other, LooseState.Returning);
                }
            }
            return after.set(slice, LooseState.Lifted);
        });
    };

    const putAllBack = () => {
        setLoose(
            (before) =>
                new Map(
                    [...before].map(([slice, state]) => [
                        slice,
                        state === LooseState.Lifted
                            ? LooseState.Returning
                            : state,
                    ]),
                ),
        );
    };

    const serve = async () => {
        const upcoming = DISHES[next] ?? DISHES[0];
        const dish = await upcoming.load().then(
            (Loaded) => ({ Loaded, place: next }),
            (error: unknown) => {
                reportError(error);
                return { Loaded: Picture, place };
            },
        );
        setServed({
            Picture: dish.Loaded,
            place: dish.place,
            servings: servings + 1,
        });
        setLeft(ALL_SLICES);
        setLoose(new Map());
        setStatus(
            t('slicesLeft', {
                count: SLICE_COUNT,
                dish: (DISHES[dish.place] ?? DISHES[0]).name,
            }),
        );
        isServing.current = false;
    };

    const letGo = (slice: number) => {
        const wasTaken = loose.get(slice) === LooseState.Flying;
        setLoose((before) => {
            const after = new Map(before);
            after.delete(slice);
            return after;
        });
        if (wasTaken && left.length === 0) {
            void serve();
        }
    };

    const sliceAt = ({ clientX, clientY }: MouseEvent): number | null =>
        button.current &&
        nearestSlice(left, button.current.getBoundingClientRect(), {
            x: clientX,
            y: clientY,
        });

    const hover = (event: PointerEvent) => {
        if (event.pointerType !== 'mouse' || isBusy() || hasReducedMotion()) {
            return;
        }
        isTouched.current = true;
        const slice = sliceAt(event);
        if (slice !== null && loose.get(slice) !== LooseState.Lifted) {
            lift(slice);
        }
    };

    const take = (event: MouseEvent) => {
        const slice = event.detail > 0 ? sliceAt(event) : left[0];
        if (slice === null || slice === undefined || isBusy()) {
            return;
        }
        isTouched.current = true;
        const rest = left.filter((other) => other !== slice);
        const isStill = hasReducedMotion();
        setLeft(rest);
        setStatus(t('slicesLeft', { count: rest.length, dish: name }));
        void DISHES[next]?.load().catch(() => undefined);
        isServing.current = rest.length === 0;
        if (isStill) {
            if (rest.length === 0) {
                void serve();
            }
            return;
        }
        setLoose((before) => new Map(before).set(slice, LooseState.Flying));
        crumbCount.current += 1;
        const id = crumbCount.current;
        setCrumbs((before) => [...before, { id, slice }]);
    };

    const liftInWave = useEffectEvent(lift);
    const endWave = useEffectEvent(putAllBack);

    useEffect(() => {
        let isLeft = false;
        const isIdle = () =>
            !isLeft && !isTouched.current && !hasReducedMotion();
        const invite = async () => {
            await Promise.allSettled(
                (roller.current?.getAnimations() ?? []).map(
                    ({ finished }) => finished,
                ),
            );
            await pause(WAVE_DELAY_MS);
            for (const slice of ALL_SLICES) {
                if (!isIdle()) {
                    return;
                }
                liftInWave(slice);
                await pause(WAVE_STEP_MS);
            }
            if (isIdle()) {
                endWave();
            }
        };
        void invite();
        return () => {
            isLeft = true;
        };
    }, []);

    const mask: MotionStyle =
        fixed.length === SLICE_COUNT ? {} : { maskImage: sliceMask(fixed) };

    return (
        <div className="flex h-(--missing-dish) items-center justify-center gap-0.5 self-center text-[length:var(--missing-digit)] leading-none font-extrabold select-none max-desktop:-mx-4 desktop:-translate-x-[0.006em] desktop:gap-[calc(var(--missing-digit)*0.035)]">
            <Digit servings={servings} />
            <Button
                aria-label={t('takeSlice', { dish: name })}
                className="missing-dish relative z-2 size-(--missing-dish) touch-manipulation rounded-full focus-visible:outline-4 focus-visible:outline-offset-6 focus-visible:outline-primary-700 large-text:h-(--missing-dish)"
                onClick={take}
                onPointerLeave={putAllBack}
                onPointerMove={hover}
                ref={button}
                size="none"
                variant="plain"
            >
                <span
                    className={cn(
                        FILLS,
                        'motion-safe:animate-[missing-dish-travel_1.9s_cubic-bezier(0.22,0.7,0.2,1)_0.35s_backwards]',
                    )}
                    key={servings}
                >
                    <span
                        className={cn(
                            FILLS,
                            'motion-safe:animate-[missing-dish-roll_1.9s_cubic-bezier(0.22,0.7,0.2,1)_0.35s_backwards]',
                        )}
                        ref={roller}
                    >
                        <span className={FILLS} style={mask}>
                            <Picture className="size-full" />
                        </span>
                        {[...loose].map(([slice, state]) => (
                            <LooseSlice
                                key={slice}
                                onGone={() => letGo(slice)}
                                Picture={Picture}
                                slice={slice}
                                state={state}
                            />
                        ))}
                    </span>
                </span>
                {crumbs.map(({ id, slice }) => (
                    <Crumbs
                        from={slicePoint(slice, CRUMBS_FROM)}
                        key={id}
                        onFallen={() =>
                            setCrumbs((before) =>
                                before.filter((crumb) => crumb.id !== id),
                            )
                        }
                    />
                ))}
            </Button>
            <Digit isLast servings={servings} />
            <span className="sr-only" role="status">
                {status}
            </span>
        </div>
    );
}
