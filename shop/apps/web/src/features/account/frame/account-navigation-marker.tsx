'use client';

import { motion } from 'motion/react';

import { useReducedMotion } from '~/components/motion/reduced';
import { Easing } from '~/components/motion/timing';
import { cn } from '~/lib/utils';

const GLIDE_SECONDS = 0.4;
const ROUND = 9999;

interface AccountNavigationMarkerProps {
    readonly className?: string;
    readonly name: string;
}

export function AccountNavigationMarker({
    className,
    name,
}: AccountNavigationMarkerProps) {
    const isStill = useReducedMotion();

    return (
        <motion.span
            aria-hidden
            className={cn(
                'pointer-events-none absolute -z-1 bg-(--account-marker)',
                className,
            )}
            layoutId={name}
            style={{ borderRadius: ROUND }}
            transition={{
                duration: isStill ? 0 : GLIDE_SECONDS,
                ease: Easing.Soft,
            }}
        />
    );
}
