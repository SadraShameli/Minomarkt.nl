import { MenuItem } from '~/scripts/menu-book-tv/menu';
import { SizeHeader } from '~/scripts/menu-book-tv/variants/kit/sizes/SizeHeader';

import { ItemList } from './ItemList';

export function GroupedItems({ items }: { items: readonly MenuItem[] }) {
    return MenuItem.sizeGroups(items).map(({ columns, items: grouped }) => (
        <div className="mino-tv-item-group" key={columns.join('|')}>
            {columns.length > 0 && <SizeHeader columns={columns} ruled />}
            <ItemList columns={columns} items={grouped} />
        </div>
    ));
}
