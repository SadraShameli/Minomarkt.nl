import { useMotionValueEvent, useScroll } from 'motion/react';
import { type RefObject, useEffect, useEffectEvent, useRef } from 'react';

import {
    dishAfterScroll,
    dishAt,
    type Runway,
    scrollToDish,
    scrollToStart,
} from './dish-steps';

interface DishScroll {
    readonly choose: (dish: number) => void;
    readonly restart: (count: number) => void;
}

const LEAST = 1;

function moveBy(top: number): void {
    if (Math.abs(top) >= LEAST) {
        window.scrollBy({ behavior: 'instant', top });
    }
}

export function useDishScroll(
    runway: RefObject<HTMLElement | null>,
    startCount: number,
    onReach: (dish: number) => void,
): DishScroll {
    const { scrollY } = useScroll();
    const count = useRef(startCount);
    const reached = useRef(0);

    const read = (): Runway => {
        const element = runway.current;
        const layer = element?.parentElement;
        return {
            count: count.current,
            distance: layer ? -layer.getBoundingClientRect().top : 0,
            height: element?.offsetHeight ?? 0,
        };
    };
    const settle = () => {
        reached.current = dishAt(read(), reached.current);
    };
    const start = useEffectEvent(() => {
        settle();
        onReach(reached.current);
    });
    const measure = useEffectEvent(settle);

    useMotionValueEvent(scrollY, 'change', () => {
        const dish = dishAfterScroll(read(), reached.current);
        if (dish !== reached.current) {
            reached.current = dish;
            onReach(dish);
        }
    });

    useEffect(() => {
        start();
        const follow = () => measure();
        window.addEventListener('resize', follow);
        return () => window.removeEventListener('resize', follow);
    }, []);

    return {
        choose: (dish) => {
            moveBy(scrollToDish(read(), dish));
            settle();
        },
        restart: (newCount) => {
            const before = read();
            count.current = newCount;
            runway.current?.style.setProperty(
                '--dish-count',
                String(newCount),
            );
            moveBy(scrollToStart(before, read().height));
            settle();
        },
    };
}
