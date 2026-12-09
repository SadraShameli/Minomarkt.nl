import type { MenuItem } from '~/scripts/menu-book-tv/menu';

import { PhotoCaption } from './PhotoCaption';
import { PhotoFrame } from './PhotoFrame';

export function ProductPhoto({
    caption = false,
    captionStyle = PhotoCaption.Center,
    className,
    item,
    rounded = false,
}: {
    caption?: boolean;
    captionStyle?: PhotoCaption;
    className: string;
    item: MenuItem | null;
    rounded?: boolean;
}) {
    return (
        <PhotoFrame
            alt={item?.title ?? ''}
            caption={caption ? item?.title : undefined}
            captionStyle={captionStyle}
            className={className}
            image={item?.image ?? null}
            rounded={rounded}
        />
    );
}
