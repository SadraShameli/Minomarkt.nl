'use client';

import { useLayoutEffect, useRef } from 'react';

import { Icon, IconName } from '~/components/icons';
import type { MotionStyle } from '~/components/motion/timing';
import { Skeleton } from '~/components/ui/skeleton';
import { Spinner } from '~/components/ui/spinner';
import { Surface } from '~/features/menu-designs/kit/surface';
import { cn } from '~/lib/utils';

import { useBoard } from './board-context';
import { ScreenProgress } from './board-state';
import type { BoardScreen } from './screens';

const PREVIEW_SCALE = '--preview-scale';

export function ScreenPreview({
    isShown = true,
    screen: {
        content,
        design: { format },
    },
}: {
    readonly isShown?: boolean;
    readonly screen: BoardScreen;
}) {
    const frame = useRef<HTMLSpanElement>(null);
    const { theme } = useBoard();
    const { heightPx, widthPx } = format;

    useLayoutEffect(() => {
        const element = frame.current;
        if (!element) {
            return;
        }
        const measure = (): void =>
            element.style.setProperty(
                PREVIEW_SCALE,
                String(element.clientWidth / widthPx),
            );
        measure();
        const sizes = new ResizeObserver(measure);
        sizes.observe(element);

        return () => sizes.disconnect();
    }, [widthPx]);

    const ratio: MotionStyle = {
        '--screen-ratio': `${widthPx} / ${heightPx}`,
    };

    return (
        <span
            aria-hidden
            className="relative block aspect-(--screen-ratio) w-full overflow-hidden"
            ref={frame}
            style={ratio}
        >
            {isShown ? (
                <span
                    className="absolute top-0 left-0 block origin-top-left scale-(--preview-scale) text-left"
                    inert
                >
                    <Surface format={format} theme={theme}>
                        {content}
                    </Surface>
                </span>
            ) : (
                <Skeleton className="absolute inset-0 rounded-none" />
            )}
        </span>
    );
}

export function ProgressMark({
    className,
    progress,
}: {
    readonly className?: string;
    readonly progress: ScreenProgress;
}) {
    if (progress === ScreenProgress.Busy) {
        return (
            <Spinner
                aria-hidden
                className={cn('text-primary-950', className)}
                role="presentation"
            />
        );
    }
    const isWaiting = progress === ScreenProgress.Waiting;

    return (
        <span
            aria-hidden
            className={cn(
                'grid size-size-30-34 shrink-0 place-items-center rounded-full bg-primary-950 text-white [&>svg]:size-size-18-20 [&>svg]:[stroke-width:3]',
                isWaiting &&
                    'bg-transparent inset-ring-4 inset-ring-primary-950/25',
                progress === ScreenProgress.Failed && 'bg-primary-700',
                className,
            )}
        >
            {!isWaiting && (
                <Icon
                    name={
                        progress === ScreenProgress.Failed
                            ? IconName.Alert
                            : IconName.Check
                    }
                />
            )}
        </span>
    );
}

export function ScreenMark({ screen }: { readonly screen: BoardScreen }) {
    const progress = useBoard().download.progress.get(screen.id);
    if (progress === undefined) {
        return null;
    }
    const isBusy = progress === ScreenProgress.Busy;
    const isReady =
        progress === ScreenProgress.Done || progress === ScreenProgress.Failed;

    return (
        <span
            className={cn(
                'pointer-events-none absolute inset-0 z-1 grid place-items-center bg-primary-50/60',
                isReady && 'bg-transparent',
            )}
        >
            <ProgressMark
                className={cn(
                    'size-size-46-54 [&>svg]:size-size-28-30',
                    isBusy && 'border-[7px]',
                )}
                progress={progress}
            />
        </span>
    );
}
