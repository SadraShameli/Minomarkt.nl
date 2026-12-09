import { MenuItem } from '~/scripts/menu-book-tv/menu';
import { ItemList } from '~/scripts/menu-book-tv/variants/kit/item-list/ItemList';
import { SizeHeader } from '~/scripts/menu-book-tv/variants/kit/sizes/SizeHeader';

import { Box } from './Box';

export enum TintBoxLayout {
    Aside = 'aside',
    Sized = 'sized',
}

export function TintBox({
    items,
    layout,
    note = '',
    raised = false,
    title,
}: {
    items: readonly MenuItem[];
    layout: TintBoxLayout;
    note?: string;
    raised?: boolean;
    title: string;
}) {
    if (items.length === 0) {
        return null;
    }

    if (layout === TintBoxLayout.Aside) {
        return (
            <Box aside raised={raised}>
                <span className="mino-tv-box__aside">
                    <span className="mino-tv-box__title">{title}</span>
                    {note !== '' && (
                        <span className="mino-tv-box__note">{note}</span>
                    )}
                </span>
                <div className="mino-tv-box__items">
                    <ItemList items={items} />
                </div>
            </Box>
        );
    }

    const columns = MenuItem.sizeColumns(items);

    return (
        <Box raised={raised}>
            <SizeHeader columns={columns}>
                <span className="mino-tv-box__title">{title}</span>
            </SizeHeader>
            <ItemList columns={columns} items={items} />
        </Box>
    );
}
