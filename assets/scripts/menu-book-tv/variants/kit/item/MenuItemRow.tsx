import clsx from 'clsx';

import type { MenuItem } from '~/scripts/menu-book-tv/menu';

import { Html } from '~/scripts/menu-book-tv/components';
import { ItemName } from '~/scripts/menu-book-tv/variants/kit/labels/ItemName';
import { SideSurcharge } from '~/scripts/menu-book-tv/variants/kit/labels/SideSurcharge';

import { ItemVariant } from './ItemVariant';

export function MenuItemRow({
    columns,
    item,
    variant,
}: {
    columns: readonly string[];
    item: MenuItem;
    variant: ItemVariant;
}) {
    return (
        <div
            className={clsx(
                'mino-tv-item',
                variant !== ItemVariant.Regular && `mino-tv-item--${variant}`,
            )}
        >
            <div className="mino-tv-item__row">
                <span className="mino-tv-item__name" data-mino-tv-fit-name>
                    <ItemName item={item} />
                </span>
                <SideSurcharge item={item} />
                <span aria-hidden="true" className="mino-tv-item__dots" />
            </div>
            <span className="mino-tv-item__price">
                {columns.length > 0 ? (
                    columns.map((column, index) => (
                        <Html
                            className="mino-tv-item__variation"
                            html={
                                item.priceFor(column) ??
                                (index === 0 ? item.price : '')
                            }
                            key={column}
                        />
                    ))
                ) : (
                    <Html html={item.price} />
                )}
            </span>
            {item.description !== '' && (
                <p className="mino-tv-item__meta">{item.description}</p>
            )}
        </div>
    );
}
