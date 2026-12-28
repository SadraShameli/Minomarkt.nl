'use client';

import type { ReactNode } from 'react';

import { OrderBagBack } from '~/components/drawings/order-bag-back';
import { OrderBagFront } from '~/components/drawings/order-bag-front';
import type { MotionStyle } from '~/components/motion/timing';
import { cn } from '~/lib/utils';

const PLACES = ['start-[26%]', 'start-[12%]', 'start-[40.5%]'] as const;
const WINDOW_OPENS_MS = 300;
const EACH_DISH_MS = 180;

export function PackingBag({
    pictures,
}: {
    readonly pictures: readonly ReactNode[];
}) {
    return (
        <span
            aria-hidden
            className="relative block size-14 flex-none overflow-clip desktop:size-[84px] [&>svg]:absolute [&>svg]:inset-0 [&>svg]:size-full"
            dir="ltr"
        >
            <OrderBagBack />
            {PLACES.slice(0, pictures.length).map((place, index) => (
                <span
                    className={cn(
                        'absolute top-[21.4%] size-[47.6%] animate-in delay-(--dish-wait) duration-800 ease-soft fill-mode-backwards slide-in-from-top-[200%] [&_svg]:size-full',
                        place,
                    )}
                    key={place}
                    style={
                        {
                            '--dish-wait': `${WINDOW_OPENS_MS + index * EACH_DISH_MS}ms`,
                        } as MotionStyle
                    }
                >
                    {pictures[index]}
                </span>
            ))}
            <OrderBagFront />
        </span>
    );
}
