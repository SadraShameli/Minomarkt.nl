import { Photo } from '~/components/photo/photo';
import type { PhotoView } from '~/content/utilities/photo-from-media';
import { unbroken } from '~/lib/unbroken';
import { cn } from '~/lib/utils';
import type { Fact } from '~/views/parts/fact-values';
import { Facts } from '~/views/parts/facts';

const HALF_PAGE_SIZES = '(max-width: 50em) 100vw, 50vw';
const HALF_PAGE_SHAPE = 0.85;

export const WITH_PHOTO = 'max-desktop:pt-0 max-desktop:first:pt-0';

export function HalfPagePhoto({
    className,
    photo,
}: {
    readonly className?: string;
    readonly photo: PhotoView;
}) {
    return (
        <div
            className={cn(
                'relative -mx-gutter h-[46svh] w-screen overflow-clip rounded-b-[28px] desktop:absolute desktop:top-0 desktop:mx-0 desktop:w-[50vw]',
                className,
            )}
        >
            <Photo
                boxShape={HALF_PAGE_SHAPE}
                className="object-(--photo-focus,50%_50%)!"
                photo={photo}
                sizes={HALF_PAGE_SIZES}
            />
        </div>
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
            <p className={cn('text-[16px] text-balance', className)}>
                {unbroken(children)}
            </p>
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
    return <Facts className={className} facts={facts} item={<li />} />;
}
