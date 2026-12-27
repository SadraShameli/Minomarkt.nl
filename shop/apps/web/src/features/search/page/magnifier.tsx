'use client';

import { AnimatePresence, motion } from 'motion/react';
import { type ComponentType, useEffect, useRef } from 'react';

import { Ayran } from '~/components/drawings/ayran';
import { Bag } from '~/components/drawings/bag';
import { Burger } from '~/components/drawings/burger';
import { Calzone } from '~/components/drawings/calzone';
import { Can } from '~/components/drawings/can';
import { DishBaklava } from '~/components/drawings/dish-baklava';
import { DishPizza } from '~/components/drawings/dish-pizza';
import { DishPlatter } from '~/components/drawings/dish-platter';
import { DishWrap } from '~/components/drawings/dish-wrap';
import type { DrawingProps } from '~/components/drawings/drawing';
import { EmptyPlate } from '~/components/drawings/empty-plate';
import { Fries } from '~/components/drawings/fries';
import { Kapsalon } from '~/components/drawings/kapsalon';
import { Kumpir } from '~/components/drawings/kumpir';
import { Magnifier as Handle } from '~/components/drawings/magnifier';
import { MagnifierShine } from '~/components/drawings/magnifier-shine';
import type { DrawingName } from '~/components/drawings/names';
import { Nuggets } from '~/components/drawings/nuggets';
import { Salad } from '~/components/drawings/salad';
import { TurkishPizza } from '~/components/drawings/turkish-pizza';
import { Wings } from '~/components/drawings/wings';
import { play } from '~/components/motion/effects';
import {
    hasReducedMotion,
    useReducedMotion,
} from '~/components/motion/reduced';
import { Easing } from '~/components/motion/timing';

const PICTURES: Partial<Record<DrawingName, ComponentType<DrawingProps>>> = {
    ayran: Ayran,
    burger: Burger,
    calzone: Calzone,
    can: Can,
    'dish-baklava': DishBaklava,
    'dish-pizza': DishPizza,
    'dish-platter': DishPlatter,
    'dish-wrap': DishWrap,
    'empty-plate': EmptyPlate,
    fries: Fries,
    kapsalon: Kapsalon,
    kumpir: Kumpir,
    nuggets: Nuggets,
    salad: Salad,
    'turkish-pizza': TurkishPizza,
    wings: Wings,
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
    const Picture = PICTURES[name] ?? Bag;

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
            className="relative mt-3.5 -mb-7 aspect-square w-full origin-[80%_80%] self-end drop-shadow-[0_22px_20px] drop-shadow-primary-950/34 transition-[opacity,translate,rotate] duration-1700 ease-glide starting:-translate-x-[55vw] starting:translate-y-[46px] starting:-rotate-32 starting:opacity-0 motion-reduce:transition-none smallest:-mb-4 desktop:mt-0 desktop:-mb-[46px]"
            ref={element}
        >
            <Handle className="size-full" />
            <span className="absolute top-[10%] left-[10%] size-[58.67%] overflow-hidden rounded-full">
                <AnimatePresence initial={false}>
                    <motion.span
                        animate={{ rotate: 0, x: 0 }}
                        className="absolute inset-[11.36%]"
                        exit={{ rotate: -24, x: '-140%' }}
                        initial={{ rotate: 24, x: '140%' }}
                        key={name}
                        transition={{
                            duration: isStill ? 0 : SWAP_SECONDS,
                            ease: Easing.Soft,
                        }}
                    >
                        <Picture className="size-full overflow-visible" />
                    </motion.span>
                </AnimatePresence>
            </span>
            <span className="pointer-events-none absolute inset-0">
                <MagnifierShine className="size-full" />
            </span>
        </div>
    );
}
