import clsx from 'clsx';

import type { MenuItem } from '~/scripts/menu-book-tv/menu';

import { Html } from '~/scripts/menu-book-tv/components';
import { useLabels, MenuLabel } from '~/scripts/menu-book-tv/menu';

export function PriceBadge({
    className,
    item,
    named = false,
}: {
    className: string;
    item: MenuItem;
    named?: boolean;
}) {
    const labels = useLabels();
    const [cheapest] = item.sizes;
    const isLowest = item.sizes.length > 1 || item.dearerSides.length > 0;
    const label = [
        named ? item.title : '',
        isLowest ? labels.text(MenuLabel.PriceFrom) : '',
    ]
        .filter((part) => part !== '')
        .join(' ')
        .replace(/^./, (letter) => letter.toLocaleUpperCase('nl'));

    return (
        <span className={clsx('mino-tv-price-badge', className)}>
            {label !== '' && (
                <span className="mino-tv-price-badge__label">{label}</span>
            )}
            <Html
                className="mino-tv-price-badge__price"
                html={cheapest?.price ?? item.price}
            />
        </span>
    );
}
