import type { SizeGroup } from '~/scripts/menu-book-tv/menu';
import type { CardSection } from '~/scripts/menu-book-tv/variants/menucard/CardSection';

import { useLabels, MenuItem, MenuLabel } from '~/scripts/menu-book-tv/menu';
import {
    ItemList,
    SectionTitle,
    SizeHeader,
} from '~/scripts/menu-book-tv/variants/kit';

export function CardSectionView({
    describedCategories,
    section,
}: {
    describedCategories: ReadonlySet<number>;
    section: CardSection;
}) {
    const labels = useLabels();
    const { category, continued, items } = section;
    const [first, ...rest] = MenuItem.sizeGroups(items);
    const intro =
        !continued && describedCategories.has(category.id)
            ? category.description
            : '';

    return (
        <section className="mino-tv-menucard__section">
            <div className="mino-tv-menucard__section-head">
                <SizeHeader columns={first?.columns ?? []}>
                    {continued ? (
                        <span className="mino-tv-menucard__continued">
                            {category.name} · {labels.text(MenuLabel.Continued)}
                        </span>
                    ) : (
                        <SectionTitle nowrap title={category.name} />
                    )}
                </SizeHeader>
            </div>
            {intro !== '' && <p className="mino-tv-menucard__intro">{intro}</p>}
            {first && <GroupList group={first} />}
            {rest.map((group) => (
                <div
                    className="mino-tv-menucard__group"
                    key={group.columns.join('|')}
                >
                    {group.columns.length > 0 && (
                        <SizeHeader columns={group.columns} ruled />
                    )}
                    <GroupList group={group} />
                </div>
            ))}
        </section>
    );
}

function GroupList({ group }: { group: SizeGroup }) {
    return <ItemList columns={group.columns} items={group.items} />;
}
