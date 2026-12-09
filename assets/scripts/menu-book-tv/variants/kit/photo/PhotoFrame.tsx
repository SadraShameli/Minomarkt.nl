import clsx from 'clsx';

import type { ImageData } from '~/scripts/menu-book-tv/types';

import { PhotoCaption } from './PhotoCaption';

export function PhotoFrame({
    alt,
    caption,
    captionStyle = PhotoCaption.Center,
    className,
    image,
    rounded = false,
}: {
    alt: string;
    caption?: string;
    captionStyle?: PhotoCaption;
    className: string;
    image: ImageData | null;
    rounded?: boolean;
}) {
    if (!image) {
        return null;
    }

    return (
        <figure
            className={clsx(
                'mino-tv-photo',
                rounded && 'mino-tv-photo--rounded',
                captionStyle !== PhotoCaption.Center &&
                    `mino-tv-photo--caption-${captionStyle}`,
                className,
            )}
        >
            <span aria-hidden="true" className="mino-tv-photo__ghost" />
            <span className="mino-tv-photo__inner">
                <img alt={alt} className="mino-tv-photo__img" src={image.url} />
            </span>
            {caption && (
                <figcaption className="mino-tv-photo__caption">
                    {caption}
                </figcaption>
            )}
        </figure>
    );
}
