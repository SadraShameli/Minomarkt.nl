import type { MenuItem } from '~/scripts/menu-book-tv/menu';

import { PhotoCaption } from './PhotoCaption';
import { ProductPhoto } from './ProductPhoto';

export function FillerPhoto({ item }: { item: MenuItem | null }) {
    if (item === null) {
        return null;
    }

    return (
        <div className="mino-tv-filler">
            <ProductPhoto
                caption
                captionStyle={PhotoCaption.Tag}
                className="mino-tv-filler__photo"
                item={item}
                rounded
            />
        </div>
    );
}
