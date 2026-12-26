'use client';

import { AnimatePresence, motion } from 'motion/react';
import { type ReactNode, useEffect, useRef, useState } from 'react';

import { OrderBagBack } from '~/components/drawings/order-bag-back';
import { OrderBagFront } from '~/components/drawings/order-bag-front';
import { useMouseArrival } from '~/components/motion/pointer';
import { hasReducedMotion } from '~/components/motion/reduced';
import type { MotionStyle } from '~/components/motion/timing';
import { cn } from '~/lib/utils';

export interface BagDish {
    readonly name: string;
    readonly picture: ReactNode;
}

const PLACES: Readonly<Record<number, readonly string[]>> = {
    1: ['top-[10.6%] left-[21.3%] w-[59.4%]'],
    2: [
        'top-[17.2%] left-[18.7%] w-[47.1%] [&_svg]:-rotate-8',
        'top-[19.4%] left-[39.4%] w-[47.1%] [&_svg]:rotate-8',
    ],
    3: [
        'top-[1.7%] left-[29.7%] w-[55.5%] [&_svg]:rotate-5',
        'top-[21.1%] left-[14.2%] w-[45.8%] [&_svg]:-rotate-12',
        'top-[25%] left-[43.9%] w-[41.3%] [&_svg]:rotate-8',
    ],
};

const SWAY = [0, -5, 4, -2, 0];
const SWAY_MS = 620;
const FIRST_FILL_MS = 650;
const NEXT_FILL_MS = 260;
const EACH_DISH_MS = 110;

export function OrderBag({ dishes }: { readonly dishes: readonly BagDish[] }) {
    const bag = useRef<HTMLDivElement>(null);
    const whole = useRef<HTMLDivElement>(null);
    const names = dishes.map(({ name }) => name).join();
    const [firstNames] = useState(names);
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
            className="absolute right-4 bottom-[-16px] aspect-310/360 w-(--bag-width) drop-shadow-[0_12px_10px] drop-shadow-primary-950/28 transition-[opacity,translate,rotate] delay-120 duration-650 ease-soft motion-reduce:transition-none desktop:right-[calc(var(--spacing-gutter)+24px)] desktop:-bottom-6 starting:translate-y-10 starting:-rotate-6 starting:opacity-0 desktop:starting:-translate-y-15"
            ref={bag}
        >
            <div
                className="relative h-full origin-bottom [&>svg]:absolute [&>svg]:inset-0 [&>svg]:size-full [&>svg]:overflow-visible"
                ref={whole}
            >
                <OrderBagBack />
                <div className="absolute inset-0 [clip-path:inset(-50%_-50%_6%)]">
                    <AnimatePresence initial={false}>
                        {dishes.map(({ name, picture }, place) => (
                            <motion.span
                                className={cn(
                                    'absolute aspect-square',
                                    PLACES[dishes.length]?.[place],
                                )}
                                exit={
                                    hasReducedMotion()
                                        ? { opacity: 0 }
                                        : { y: '150%' }
                                }
                                key={`${names}:${name}`}
                                transition={{
                                    duration: hasReducedMotion() ? 0 : 0.26,
                                    ease: [0.5, 0, 0.9, 0.5],
                                }}
                            >
                                <span
                                    className="block size-full transition-[translate] delay-(--fill-wait) duration-720 ease-[cubic-bezier(0.34,1.45,0.64,1)] motion-reduce:transition-none starting:translate-y-[150%] [&_svg]:size-full [&_svg]:overflow-visible"
                                    style={
                                        {
                                            '--fill-wait': `${(names === firstNames ? FIRST_FILL_MS : NEXT_FILL_MS) + place * EACH_DISH_MS}ms`,
                                        } as MotionStyle
                                    }
                                >
                                    {picture}
                                </span>
                            </motion.span>
                        ))}
                    </AnimatePresence>
                </div>
                <OrderBagFront />
            </div>
        </div>
    );
}
