import { RevealMovement } from '~/components/motion/details';
import { Photo } from '~/components/photo/photo';
import type { PhotoView } from '~/content/utilities/photo-from-media';
import { unbroken } from '~/lib/unbroken';
import { cn } from '~/lib/utils';
import { type Fact, Facts } from '~/views/parts/facts';

import { LayerReveal } from './layer-reveal';

const HALF_PAGE_SIZES = '(max-width: 50em) 100vw, 50vw';
const HALF_PAGE_SHAPE = 0.85;

export const DRAWING_POPS =
    '[&_[data-movement]>svg]:origin-bottom [&_[data-movement]>svg]:[--drawing-from:translateY(20px)_scale(0.8)] [&_[data-movement]>svg]:in-revealing:animate-reveal-drawing';

const FACT = [
    'unrevealed:opacity-0 revealing:animate-reveal [--reveal-name:entrance-climb] [--reveal-time:800ms] [--reveal-wait:0ms] nth-2:[--reveal-wait:130ms] nth-3:[--reveal-wait:260ms] nth-4:[--reveal-wait:390ms] nth-5:[--reveal-wait:520ms]',
    '[--drawing-wait:150ms] nth-2:[--drawing-wait:280ms] nth-3:[--drawing-wait:410ms] nth-4:[--drawing-wait:540ms] nth-5:[--drawing-wait:670ms]',
    DRAWING_POPS,
].join(' ');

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
                'relative -mx-gutter h-[46svh] w-screen overflow-clip rounded-b-[28px] desktop:absolute desktop:top-0 desktop:mx-0 desktop:w-[50vw]',
                className,
            )}
            moving={{ movement: RevealMovement.Lift, time: 1300 }}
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
                moving={{
                    movement: RevealMovement.Rise,
                    time: 800,
                    wait: 100,
                }}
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
            item={<LayerReveal className={FACT} render={<li />} />}
        />
    );
}
