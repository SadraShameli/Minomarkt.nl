import clsx from 'clsx';

import type { MenuItem } from '~/scripts/menu-book-tv/menu';

import {
    PhotoCaption,
    ProductPhoto,
} from '~/scripts/menu-book-tv/variants/kit';

export enum PhotoPairLayout {
    Staggered = 'staggered',
    Even = 'even',
}

const SIZES: Record<PhotoPairLayout, readonly [string, string]> = {
    [PhotoPairLayout.Staggered]: [
        'mino-tv-creme__photo--large',
        'mino-tv-creme__photo--small',
    ],
    [PhotoPairLayout.Even]: [
        'mino-tv-creme__photo--medium',
        'mino-tv-creme__photo--medium',
    ],
};

export function PhotoPair({
    first,
    layout,
    second,
}: {
    first: MenuItem | null;
    layout: PhotoPairLayout;
    second: MenuItem | null;
}) {
    const [firstSize, secondSize] = SIZES[layout];
    const staggered = layout === PhotoPairLayout.Staggered;

    return (
        <div
            className={clsx(
                'mino-tv-creme__photos',
                `mino-tv-creme__photos--${layout}`,
            )}
        >
            <ProductPhoto
                caption
                className={clsx(
                    firstSize,
                    'mino-tv-creme__pair-photo',
                    'mino-tv-creme__pair-photo--start',
                    staggered && 'mino-tv-creme__pair-photo--staggered-start',
                )}
                item={first}
            />
            <ProductPhoto
                caption
                captionStyle={PhotoCaption.End}
                className={clsx(
                    secondSize,
                    'mino-tv-creme__pair-photo',
                    'mino-tv-creme__pair-photo--end',
                    staggered && 'mino-tv-creme__pair-photo--staggered-end',
                )}
                item={second}
            />
        </div>
    );
}
