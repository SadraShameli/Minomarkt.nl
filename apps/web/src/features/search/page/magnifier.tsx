'use client';

import { AnimatePresence, motion } from 'motion/react';
import {
    type ComponentType,
    lazy,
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
import {
    hasReducedMotion,
    useReducedMotion,
} from '~/components/motion/reduced';
import { Easing } from '~/components/motion/timing';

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

const SWAP_SECONDS = 0.62;
const SHAKE_MS = 700;
const SHAKE = [0, -9, 8, -6, 4, 0];

interface MagnifierProps {
    readonly name: DrawingName;
    readonly shakes: number;
}

export function Magnifier({ name, shakes }: MagnifierProps) {
    const element = useRef<HTMLDivElement>(null);
    const isStill = useReducedMotion();
    const shown = useDeferredValue(name);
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
            className="relative mt-3.5 -mb-7 aspect-square w-full origin-[80%_80%] self-end drop-shadow-[0_22px_20px] drop-shadow-primary-950/34 transition-[opacity,translate,rotate] duration-1700 ease-glide motion-reduce:transition-none desktop:mt-0 desktop:-mb-[46px] starting:-translate-x-[55vw] starting:translate-y-[46px] starting:-rotate-32 starting:opacity-0 smallest:-mb-4"
            ref={element}
        >
            <Handle className="size-full" />
            <span className="absolute top-[10%] start-[10%] size-[58.67%] overflow-hidden rounded-full">
                <Suspense fallback={null}>
                    <AnimatePresence initial={false}>
                        <motion.span
                            animate={{ rotate: 0, x: 0 }}
                            className="absolute inset-[11.36%]"
                            exit={{ rotate: -24, x: '-140%' }}
                            initial={{ rotate: 24, x: '140%' }}
                            key={shown}
                            transition={{
                                duration: isStill ? 0 : SWAP_SECONDS,
                                ease: Easing.Soft,
                            }}
                        >
                            <Picture className="size-full overflow-visible" />
                        </motion.span>
                    </AnimatePresence>
                </Suspense>
            </span>
            <span className="pointer-events-none absolute inset-0">
                <MagnifierShine className="size-full" />
            </span>
        </div>
    );
}
