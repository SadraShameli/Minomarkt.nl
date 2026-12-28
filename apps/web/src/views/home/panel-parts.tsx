import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { Photo } from '~/components/photo/photo';
import type { PhotoView } from '~/content/utilities/photo-from-media';
import { unbroken } from '~/lib/unbroken';
import { cn } from '~/lib/utils';
import type { Fact } from '~/views/parts/fact-values';
import { Facts } from '~/views/parts/facts';

const HALF_PAGE_SIZES = '(max-width: 50em) 100vw, 50vw';
const HALF_PAGE_SHAPE = 0.85;

export const WITH_PHOTO = 'max-desktop:pt-0 max-desktop:first:pt-0';

const FACT = '[--enter-y:90px]';

export function HalfPagePhoto({
    className,
    photo,
}: {
    readonly className?: string;
    readonly photo: PhotoView;
}) {
    return (
        <Enter
            className={cn(
                'relative -mx-gutter h-[46svh] w-screen overflow-clip rounded-b-[28px] desktop:absolute desktop:top-0 desktop:mx-0 desktop:w-[50vw] max-desktop:waiting:opacity-100 desktop:entering:animate-[enter-photo_1300ms_var(--ease-soft)_backwards]',
                className,
            )}
        >
            <Photo
                boxShape={HALF_PAGE_SHAPE}
                className="object-(--photo-focus,50%_50%)!"
                photo={photo}
                sizes={HALF_PAGE_SIZES}
            />
        </Enter>
    );
}

export function PanelText({
    children,
    className,
}: {
    readonly children: string;
    readonly className?: string | undefined;
}) {
    return (
        children !== '' && (
            <Enter
                className={cn('text-[16px] text-balance', className)}
                effect={EntranceEffect.Rise}
                render={<p />}
            >
                {unbroken(children)}
            </Enter>
        )
    );
}

export function PanelFacts({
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
                <Enter
                    className={FACT}
                    effect={EntranceEffect.Rise}
                    render={<li />}
                />
            }
        />
    );
}
