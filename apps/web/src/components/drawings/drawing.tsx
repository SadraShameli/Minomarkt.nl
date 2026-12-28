import type { ReactNode } from 'react';

import { cn } from '~/lib/utils';

export interface DrawingProps {
    readonly className?: string | undefined;
}

interface FrameProps extends DrawingProps {
    readonly children: ReactNode;
    readonly hasShadow?: boolean;
    readonly height?: string;
    readonly preserveAspectRatio?: string;
    readonly viewBox: string;
    readonly width?: string;
}

const SHADOW =
    'overflow-visible drop-shadow-[0_10px_9px] drop-shadow-primary-950/26';

export function Drawing({
    children,
    className,
    hasShadow = false,
    height,
    preserveAspectRatio,
    viewBox,
    width,
}: FrameProps) {
    return (
        <svg
            aria-hidden
            className={cn('block', hasShadow && SHADOW, className)}
            height={height}
            preserveAspectRatio={preserveAspectRatio}
            viewBox={viewBox}
            width={width}
        >
            {children}
        </svg>
    );
}
