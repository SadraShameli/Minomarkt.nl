import clsx from 'clsx';

import { useLabels, ProductLabelKey } from '~/scripts/menu-book-tv/menu';
import {
    LABEL_TEXT,
    LabelIcon,
} from '~/scripts/menu-book-tv/variants/kit/labels/LabelIcon';

export function Legend({ footer = false }: { footer?: boolean }) {
    const labels = useLabels();
    return (
        <span
            className={clsx(
                'mino-tv-legend',
                footer && 'mino-tv-legend--footer',
            )}
        >
            {Object.values(ProductLabelKey).map((label) => (
                <span className="mino-tv-legend__item" key={label}>
                    <LabelIcon
                        className={clsx(
                            'mino-tv-legend__icon',
                            `mino-tv-legend__icon--${label}`,
                        )}
                        label={label}
                    />
                    {labels.text(LABEL_TEXT[label])}
                </span>
            ))}
        </span>
    );
}
