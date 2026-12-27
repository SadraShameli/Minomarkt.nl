'use client';

import { useEffect, useRef } from 'react';

import { useMouseArrival } from '~/components/motion/pointer';
import { hasReducedMotion } from '~/components/motion/reduced';
import {
    type BagDish,
    BagDishes,
    type BagPlace,
} from '~/features/menu/bag-dishes';

function placeOf(className: string): BagPlace {
    return { className, sunkX: '0%', sunkY: '150%' };
}

const PLACES: Readonly<Record<number, readonly BagPlace[]>> = {
    1: [placeOf('top-[10.6%] start-[21.3%] w-[59.4%]')],
    2: [
        placeOf('top-[17.2%] start-[18.7%] w-[47.1%] [&_svg]:-rotate-8'),
        placeOf('top-[19.4%] start-[39.4%] w-[47.1%] [&_svg]:rotate-8'),
    ],
    3: [
        placeOf('top-[1.7%] start-[29.7%] w-[55.5%] [&_svg]:rotate-5'),
        placeOf('top-[21.1%] start-[14.2%] w-[45.8%] [&_svg]:-rotate-12'),
        placeOf('top-[25%] start-[43.9%] w-[41.3%] [&_svg]:rotate-8'),
    ],
};

const SWAY = [0, -5, 4, -2, 0];
const SWAY_MS = 620;

export function OrderBag({ dishes }: { readonly dishes: readonly BagDish[] }) {
    const bag = useRef<HTMLDivElement>(null);
    const whole = useRef<HTMLDivElement>(null);
    const names = dishes.map(({ name }) => name).join(',');
    const shown = useRef(names);

    function sway(): void {
        const element = whole.current;
        if (
            element &&
            !hasReducedMotion() &&
            element.getAnimations().length === 0
        ) {
            element.animate(
                SWAY.map((degrees) => ({ rotate: `${degrees}deg` })),
                { duration: SWAY_MS, easing: 'ease-in-out' },
            );
        }
    }

    useMouseArrival(bag, sway);

    useEffect(() => {
        if (shown.current !== names) {
            shown.current = names;
            sway();
        }
    }, [names]);

    return (
        <div
            aria-hidden
            className="absolute end-4 bottom-[-16px] aspect-310/360 w-(--bag-width) drop-shadow-[0_12px_10px] drop-shadow-primary-950/28 transition-[opacity,translate,rotate] delay-120 duration-650 ease-soft motion-reduce:transition-none desktop:end-[calc(var(--spacing-gutter)+24px)] desktop:-bottom-6 starting:translate-y-10 starting:-rotate-6 starting:opacity-0 desktop:starting:-translate-y-15"
            ref={bag}
        >
            <BagDishes
                className="origin-bottom"
                dishes={dishes}
                places={PLACES[dishes.length] ?? []}
                ref={whole}
            />
        </div>
    );
}
