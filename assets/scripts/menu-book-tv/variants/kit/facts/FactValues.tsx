import { Fragment } from 'react';

import type { FactValue } from '~/scripts/menu-book-tv/menu';

import { Html } from '~/scripts/menu-book-tv/components';
import { MenuLabel, useLabels } from '~/scripts/menu-book-tv/menu';

const SEPARATOR = ' · ';

export function FactValues({ values }: { values: readonly FactValue[] }) {
    const labels = useLabels();

    return values.map(({ label, surcharge }, index) => (
        <Fragment key={label}>
            {index > 0 && SEPARATOR}
            {surcharge === '' ? (
                label
            ) : (
                <Html
                    className="mino-tv-facts__extra"
                    html={labels.fill(MenuLabel.PriceExtra, label, surcharge)}
                />
            )}
        </Fragment>
    ));
}
