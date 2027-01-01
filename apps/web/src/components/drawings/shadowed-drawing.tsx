import type { ReactNode } from 'react';

import { cn } from '~/lib/utils';

const SHADOW = 'drop-shadow-[0_22px_20px] drop-shadow-primary-950/34';

const BESIDE = [
    '[--beside-size:min(54vw,780px,100svh-176px,100vw-2*var(--spacing-gutter)-var(--beside-column)-40px)]',
    'absolute top-[calc((100svh+82px-var(--beside-size))/2)] end-gutter hidden w-(--beside-size)',
    'desktop:block desktop:portrait:top-[118px]',
];

interface ShadowedDrawingProps {
    readonly children: ReactNode;
    readonly className?: string;
    readonly isBeside?: boolean;
}

export function ShadowedDrawing({
    children,
    className,
    isBeside = false,
}: ShadowedDrawingProps) {
    return (
        <div
            aria-hidden
            className={cn(
                SHADOW,
                isBeside && BESIDE,
                '[&_svg]:h-auto [&_svg]:w-full',
                className,
            )}
        >
            {children}
        </div>
    );
}
