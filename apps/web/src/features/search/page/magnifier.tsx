'use client';

import { AnimatePresence } from 'motion/react';
import {
    type ComponentType,
    lazy,
    type ReactNode,
    Suspense,
    useDeferredValue,
    useEffect,
    useRef,
} from 'react';

import { Bag } from '~/components/drawings/bag';
import type { DrawingProps } from '~/components/drawings/drawing';
import { Magnifier as Handle } from '~/components/drawings/magnifier';
import { MagnifierShine } from '~/components/drawings/magnifier-shine';
import type { DrawingName } from '~/components/drawings/names';
import { play } from '~/components/motion/effects';
import { useHasChanged, useLeaving } from '~/components/motion/presence';
import { hasReducedMotion } from '~/components/motion/reduced';
import { Easing } from '~/components/motion/timing';
import { cn } from '~/lib/utils';

type Picture = ComponentType<DrawingProps>;

function loaded(load: () => Promise<Picture>) {
    return lazy(async () => {
        try {
            return { default: await load() };
        } catch (error) {
            reportError(error);
            return { default: Bag };
        }
    });
}

const PICTURES: Partial<Record<DrawingName, Picture>> = {
    ayran: loaded(
        async () => (await import('~/components/drawings/ayran')).Ayran,
    ),
    burger: loaded(
        async () => (await import('~/components/drawings/burger')).Burger,
    ),
    calzone: loaded(
        async () => (await import('~/components/drawings/calzone')).Calzone,
    ),
    can: loaded(async () => (await import('~/components/drawings/can')).Can),
    'dish-baklava': loaded(
        async () =>
            (await import('~/components/drawings/dish-baklava')).DishBaklava,
    ),
    'dish-pizza': loaded(
        async () =>
            (await import('~/components/drawings/dish-pizza')).DishPizza,
    ),
    'dish-platter': loaded(
        async () =>
            (await import('~/components/drawings/dish-platter')).DishPlatter,
    ),
    'dish-wrap': loaded(
        async () => (await import('~/components/drawings/dish-wrap')).DishWrap,
    ),
    'empty-plate': loaded(
        async () =>
            (await import('~/components/drawings/empty-plate')).EmptyPlate,
    ),
    fries: loaded(
        async () => (await import('~/components/drawings/fries')).Fries,
    ),
    kapsalon: loaded(
        async () => (await import('~/components/drawings/kapsalon')).Kapsalon,
    ),
    kumpir: loaded(
        async () => (await import('~/components/drawings/kumpir')).Kumpir,
    ),
    nuggets: loaded(
        async () => (await import('~/components/drawings/nuggets')).Nuggets,
    ),
    salad: loaded(
        async () => (await import('~/components/drawings/salad')).Salad,
    ),
    'turkish-pizza': loaded(
        async () =>
            (await import('~/components/drawings/turkish-pizza')).TurkishPizza,
    ),
    wings: loaded(
        async () => (await import('~/components/drawings/wings')).Wings,
    ),
};

const SHAKE_MS = 700;
const SHAKE = [0, -9, 8, -6, 4, 0];

function SwappedPicture({
    children,
    slidesIn,
}: {
    readonly children: ReactNode;
    readonly slidesIn: boolean;
}) {
    const picture = useRef<HTMLSpanElement>(null);
    const isLeaving = useLeaving(picture);

    return (
        <span
            className={cn(
                'absolute inset-[11.36%] transition-[rotate,translate] duration-620 ease-soft motion-reduce:transition-none',
                slidesIn &&
                    'starting:translate-x-[calc(140%*var(--forward))] starting:rotate-[calc(24deg*var(--forward))]',
                isLeaving &&
                    'translate-x-[calc(-140%*var(--forward))] rotate-[calc(-24deg*var(--forward))]',
            )}
            ref={picture}
        >
            {children}
        </span>
    );
}

interface MagnifierProps {
    readonly name: DrawingName;
    readonly shakes: number;
}

export function Magnifier({ name, shakes }: MagnifierProps) {
    const element = useRef<HTMLDivElement>(null);
    const shown = useDeferredValue(name);
    const isSwapped = useHasChanged(shown);
    const Picture = PICTURES[shown] ?? Bag;

    useEffect(() => {
        if (shakes > 0 && element.current && !hasReducedMotion()) {
            play(
                element.current,
                SHAKE.map((degrees) => ({ rotate: `${degrees}deg` })),
                { delay: 0, duration: SHAKE_MS, easing: Easing.Glide },
            );
        }
    }, [shakes]);

    return (
        <div
            aria-hidden
            className="relative mt-3.5 -mb-7 aspect-square w-full origin-[80%_80%] self-end drop-shadow-[0_22px_20px] drop-shadow-primary-950/34 transition-[opacity,translate,rotate] duration-1700 ease-glide motion-reduce:transition-none desktop:mt-0 desktop:-mb-[46px] starting:translate-x-[calc(-55vw*var(--forward))] starting:translate-y-[46px] starting:rotate-[calc(-32deg*var(--forward))] starting:opacity-0 smallest:-mb-4"
            ref={element}
        >
            <Handle className="size-full" />
            <span className="absolute start-[10%] top-[10%] size-[58.67%] overflow-hidden rounded-full">
                <Suspense fallback={null}>
                    <AnimatePresence initial={false}>
                        <SwappedPicture key={shown} slidesIn={isSwapped}>
                            <Picture className="size-full overflow-visible" />
                        </SwappedPicture>
                    </AnimatePresence>
                </Suspense>
            </span>
            <span className="pointer-events-none absolute inset-0">
                <MagnifierShine className="size-full" />
            </span>
        </div>
    );
}
