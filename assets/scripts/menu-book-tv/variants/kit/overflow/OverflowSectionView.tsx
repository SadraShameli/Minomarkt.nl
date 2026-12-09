import { MenuItem } from '~/scripts/menu-book-tv/menu';
import { DrinksBox } from '~/scripts/menu-book-tv/variants/kit/drinks/DrinksBox';
import { ItemList } from '~/scripts/menu-book-tv/variants/kit/item-list/ItemList';
import { SectionTitle } from '~/scripts/menu-book-tv/variants/kit/section-title/SectionTitle';
import { SizeHeader } from '~/scripts/menu-book-tv/variants/kit/sizes/SizeHeader';

import type { OverflowSection } from './OverflowSection';

export function OverflowSectionView({
    className,
    section,
}: {
    className: string;
    section: OverflowSection;
}) {
    if (section.compact) {
        return <DrinksBox items={section.items} title={section.title} />;
    }

    const sizes = MenuItem.sizeColumns(section.items);

    return (
        <div className={className}>
            <SectionTitle title={section.title} />
            {sizes.length > 0 && <SizeHeader columns={sizes} />}
            <ItemList columns={sizes} items={section.items} />
        </div>
    );
}
