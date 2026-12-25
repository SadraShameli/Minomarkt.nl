import clsx from 'clsx';

import type { MenuItem } from '~/scripts/menu-book-tv/menu';

import { useLabels } from '~/scripts/menu-book-tv/menu';

import { LABEL_TEXT, LabelIcon } from './LabelIcon';

const NO_BREAK_SPACE = '\u00a0';

export function ItemName({ item }: { item: MenuItem }) {
    const labels = useLabels();
    if (item.labels.length === 0) {
        return item.title;
    }

    return (
        <>
            {item.title}
            <span className="mino-tv-item-name">
                {NO_BREAK_SPACE}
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
