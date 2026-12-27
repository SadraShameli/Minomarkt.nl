'use client';

import { AnimatePresence } from 'motion/react';
import { type ReactNode, type Ref, useRef, useState } from 'react';

import { OrderBagBack } from '~/components/drawings/order-bag-back';
import { OrderBagFront } from '~/components/drawings/order-bag-front';
import { useLeaving } from '~/components/motion/presence';
import type { MotionStyle } from '~/components/motion/timing';
import { cn } from '~/lib/utils';

export interface BagDish {
    readonly name: string;
    readonly picture: ReactNode;
}

export interface BagPlace {
    readonly className: string;
    readonly sunkX: string;
    readonly sunkY: string;
}

interface BagDishesProps {
    readonly className?: string;
    readonly dishClassName?: string;
    readonly dishes: readonly BagDish[];
    readonly places: readonly BagPlace[];
    readonly ref?: Ref<HTMLDivElement>;
}

interface PackedDishProps {
    readonly className: string;
    readonly dishClassName: string | undefined;
    readonly picture: ReactNode;
    readonly style: MotionStyle;
}

const FIRST_FILL_MS = 650;
const NEXT_FILL_MS = 260;
const EACH_DISH_MS = 110;

function PackedDish({
    className,
    dishClassName,
    picture,
    style,
}: PackedDishProps) {
    const dish = useRef<HTMLSpanElement>(null);
    const isLeaving = useLeaving(dish);

    return (
        <span
            className={cn(
                'absolute aspect-square transition-[translate] duration-260 ease-[cubic-bezier(0.5,0,0.9,0.5)] motion-reduce:transition-none',
                className,
                isLeaving &&
                    '[translate:var(--sunk-x)_var(--sunk-y)] motion-reduce:opacity-0',
            )}
            ref={dish}
            style={style}
        >
            <span
                className={cn(
                    'block size-full transition-[translate] delay-(--fill-wait) duration-720 ease-[cubic-bezier(0.34,1.45,0.64,1)] motion-reduce:transition-none starting:[translate:var(--sunk-x)_var(--sunk-y)] [&_svg]:size-full [&_svg]:overflow-visible',
                    dishClassName,
                )}
            >
                {picture}
            </span>
        </span>
    );
}

export function BagDishes({
    className,
    dishClassName,
    dishes,
    places,
    ref,
}: BagDishesProps) {
    const names = dishes.map(({ name }) => name).join(',');
    const [firstNames] = useState(names);
    const firstWait = names === firstNames ? FIRST_FILL_MS : NEXT_FILL_MS;

    return (
        <div
            className={cn(
                'relative h-full [&>svg]:absolute [&>svg]:inset-0 [&>svg]:size-full [&>svg]:overflow-visible',
                className,
            )}
            dir="ltr"
            ref={ref}
        >
            <OrderBagBack />
            <div className="absolute inset-0 [clip-path:inset(-50%_-50%_6%)]">
                <AnimatePresence initial={false}>
                    {dishes.flatMap(({ name, picture }, index) => {
                        const place = places[index];
                        if (!place) {
                            return [];
                        }
                        const style: MotionStyle = {
                            '--fill-wait': `${firstWait + index * EACH_DISH_MS}ms`,
                            '--sunk-x': place.sunkX,
                            '--sunk-y': place.sunkY,
                        };
                        return (
                            <PackedDish
                                className={place.className}
                                dishClassName={dishClassName}
                                key={`${names}:${name}`}
                                picture={picture}
                                style={style}
                            />
                        );
                    })}
                </AnimatePresence>
            </div>
            <OrderBagFront />
        </div>
    );
}
