import type { MenuItem } from '~/scripts/menu-book-tv/menu';

import { Html } from '~/scripts/menu-book-tv/components';
import { MenuLabel, useLabels } from '~/scripts/menu-book-tv/menu';

export function SideSurcharge({ item }: { item: MenuItem }) {
    const labels = useLabels();

    return item.dearerSides.map(({ label, surcharge }) => (
        <Html
            className="mino-tv-side-surcharge"
            html={labels.fill(
                MenuLabel.PriceWith,
                label.toLocaleLowerCase('nl'),
                surcharge,
            )}
            key={label}
        />
    ));
}
