import clsx from 'clsx';

import type { MenuItem } from '~/scripts/menu-book-tv/menu';

import { useLabels } from '~/scripts/menu-book-tv/menu';

import { LABEL_TEXT, LabelIcon } from './LabelIcon';

export function ItemName({ item }: { item: MenuItem }) {
    const labels = useLabels();
    if (item.labels.length === 0) {
        return item.title;
    }
    const split = item.title.lastIndexOf(' ') + 1;

    return (
        <>
            {item.title.slice(0, split)}
            <span className="mino-tv-item-name">
                {item.title.slice(split)}
                {item.labels.map((label) => (
                    <span
                        aria-label={labels.text(LABEL_TEXT[label])}
                        className={clsx(
                            'mino-tv-item-name__badge',
                            `mino-tv-item-name__badge--${label}`,
                        )}
                        key={label}
                        role="img"
                    >
                        <LabelIcon
                            className="mino-tv-item-name__icon"
                            label={label}
                        />
                    </span>
                ))}
            </span>
        </>
    );
}
