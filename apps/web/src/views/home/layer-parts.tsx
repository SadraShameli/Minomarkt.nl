import { EntranceEffect } from '~/components/motion/effects';
import { Photo } from '~/components/photo/photo';
import type { PhotoView } from '~/content/utilities/photo-from-media';
import { unbroken } from '~/lib/unbroken';
import { cn } from '~/lib/utils';
import { type Fact, Facts } from '~/views/parts/facts';

import { LayerReveal } from './layer-reveal';

const HALF_PAGE_SIZES = '(max-width: 50em) 100vw, 50vw';
const HALF_PAGE_SHAPE = 0.85;

export const DRAWING_POPS =
    '[&_[data-movement]>svg]:origin-bottom [&_[data-movement]>svg]:[--drawing-from:translateY(20px)_scale(0.8)] [&_[data-movement]>svg]:in-entering:animate-reveal-drawing';

const FACT = `[--drawing-wait:calc(var(--enter-wait)+150ms)] [--enter-y:90px] ${DRAWING_POPS}`;

export function HalfPagePhoto({
    className,
    photo,
}: {
    readonly className?: string;
    readonly photo: PhotoView;
}) {
    return (
        <LayerReveal
            className={cn(
                'relative -mx-gutter h-[46svh] w-screen overflow-clip rounded-b-[28px] desktop:absolute desktop:top-0 desktop:mx-0 desktop:w-[50vw] entering:animate-[enter-photo_1300ms_var(--ease-soft)_backwards]',
                className,
            )}
        >
            <Photo
                boxShape={HALF_PAGE_SHAPE}
                className="object-(--photo-focus,50%_50%)!"
                photo={photo}
                sizes={HALF_PAGE_SIZES}
            />
        </LayerReveal>
    );
}

export function LayerText({
    children,
    className,
}: {
    readonly children: string;
    readonly className?: string;
}) {
    return (
        children !== '' && (
            <LayerReveal
                className={cn('text-[16px] text-balance', className)}
                effect={EntranceEffect.Rise}
                render={<p />}
            >
                {unbroken(children)}
            </LayerReveal>
        )
    );
}

export function LayerFacts({
    className,
    facts,
}: {
    readonly className?: string;
    readonly facts: readonly Fact[];
}) {
    return (
        <Facts
            className={className}
            facts={facts}
            item={
                <LayerReveal
                    className={FACT}
                    effect={EntranceEffect.Rise}
                    render={<li />}
                />
            }
        />
    );
}
