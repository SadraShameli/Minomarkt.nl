import clsx from 'clsx';
import { Fragment } from 'react';

import type { MenuItem } from '~/scripts/menu-book-tv/menu';

import { Html } from '~/scripts/menu-book-tv/components';
import { Box } from '~/scripts/menu-book-tv/variants/kit/box/Box';
import { SectionTitle } from '~/scripts/menu-book-tv/variants/kit/section-title/SectionTitle';

const SEPARATOR = '\u00a0·';
const THUMBNAILS = 4;

interface PriceRow {
    price: string;
    names: string[];
}

function priceRows(items: readonly MenuItem[]): PriceRow[] {
    const rows = new Map<string, string[]>();
    for (const item of items) {
        rows.set(item.price, [...(rows.get(item.price) ?? []), item.title]);
    }
    return Array.from(rows, ([price, names]) => ({ price, names }));
}

export function DrinksBox({
    className,
    items,
    title,
}: {
    className?: string;
    items: readonly MenuItem[];
    title: string;
}) {
    if (items.length === 0) {
        return null;
    }
    const thumbnails = items
        .filter((item) => item.image !== null)
        .slice(0, THUMBNAILS);

    return (
        <Box className={clsx('mino-tv-drinks', className)} raised>
            <div className="mino-tv-drinks__head">
                <SectionTitle title={title} />
                <span aria-hidden="true" className="mino-tv-drinks__thumbs">
                    {thumbnails.map((item) => (
                        <img
                            alt=""
                            className="mino-tv-drinks__thumb"
                            key={item.id}
                            src={item.image?.url}
                        />
                    ))}
                </span>
            </div>
            <div className="mino-tv-drinks__rows">
                {priceRows(items).map((row) => (
                    <div className="mino-tv-drinks__row" key={row.price}>
                        <Html
                            className="mino-tv-drinks__price"
                            html={row.price}
                        />
                        <span className="mino-tv-drinks__names">
                            {row.names.map((name, index) => (
                                <Fragment key={name}>
                                    <span className="mino-tv-drinks__name">
                                        {name}
                                        {index < row.names.length - 1 &&
                                            SEPARATOR}
                                    </span>{' '}
                                </Fragment>
                            ))}
                        </span>
                    </div>
                ))}
            </div>
        </Box>
    );
}
