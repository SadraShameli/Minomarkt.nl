import type { CategorySection } from '~/scripts/menu-book-tv/variants/grillmenu/CategorySection';

import { MenuItem } from '~/scripts/menu-book-tv/menu';
import {
    ItemList,
    Legend,
    SectionTitle,
    SizeHeader,
} from '~/scripts/menu-book-tv/variants/kit';

const RAISED_COLUMNS = 2;

export function FrontSection({
    raised = false,
    section,
}: {
    raised?: boolean;
    section: CategorySection;
}) {
    const columns = MenuItem.sizeColumns(section.items);
    const half = Math.ceil(section.items.length / RAISED_COLUMNS);
    const list = (items: readonly MenuItem[]) => (
        <ItemList columns={columns} items={items} />
    );

    if (!raised) {
        return (
            <section className="mino-tv-grillmenu__section">
                <SizeHeader columns={columns}>
                    <SectionTitle nowrap title={section.category.name} />
                </SizeHeader>
                {list(section.items)}
            </section>
        );
    }

    return (
        <section className="mino-tv-grillmenu__section mino-tv-grillmenu__section--raised">
            <SectionTitle
                aside={<Legend />}
                rule
                title={section.category.name}
            />
            <div className="mino-tv-grillmenu__grid">
                {[section.items.slice(0, half), section.items.slice(half)].map(
                    (items, index) => (
                        <div className="mino-tv-grillmenu__cell" key={index}>
                            {columns.length > 0 && (
                                <SizeHeader columns={columns} ruled />
                            )}
                            {list(items)}
                        </div>
                    ),
                )}
            </div>
        </section>
    );
}
