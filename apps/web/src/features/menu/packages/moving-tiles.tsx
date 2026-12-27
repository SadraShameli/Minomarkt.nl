'use client';

import { AnimatePresence, motion } from 'motion/react';
import type { ReactNode } from 'react';

import { useReducedMotion } from '~/components/motion/reduced';
import { Easing } from '~/components/motion/timing';

export interface MovingTile {
    readonly className: string;
    readonly content: ReactNode;
    readonly id: string;
}

const MOVE_SECONDS = 0.6;
const HIDDEN = { opacity: 0 } as const;
const SHOWN = { opacity: 1 } as const;

export function MovingTiles({
    tiles,
}: {
    readonly tiles: readonly MovingTile[];
}) {
    const isStill = useReducedMotion();
    const order = tiles.map(({ id }) => id).join(',');

    return (
        <ul className="relative grid grid-cols-2 gap-2 desktop:auto-rows-[minmax(296px,auto)] desktop:grid-cols-4 desktop:gap-4 large-text:grid-cols-1">
            <AnimatePresence initial={false} mode="popLayout">
                {tiles.map(({ className, content, id }) => (
                    <motion.li
                        animate={SHOWN}
                        className={className}
                        exit={HIDDEN}
                        initial={HIDDEN}
                        key={id}
                        layout="position"
                        layoutDependency={order}
                        transition={{
                            duration: isStill ? 0 : MOVE_SECONDS,
                            ease: Easing.Soft,
                        }}
                    >
                        {content}
                    </motion.li>
                ))}
            </AnimatePresence>
        </ul>
    );
}
