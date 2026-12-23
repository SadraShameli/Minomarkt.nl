import type { MenuItem } from '~/scripts/menu-book-tv/menu';

import {
    PhotoCaption,
    ProductPhoto,
} from '~/scripts/menu-book-tv/variants/kit';

export function FillerPhoto({ item }: { item: MenuItem }) {
    return (
        <div className="mino-tv-creme__filler">
            <ProductPhoto
                caption
                captionStyle={PhotoCaption.Tag}
                className="mino-tv-creme__filler-photo"
                item={item}
                rounded
            />
        </div>
    );
}
