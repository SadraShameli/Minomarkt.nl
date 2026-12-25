import { MenuLabel, useLabels } from '~/scripts/menu-book-tv/menu';
import { DrinksBox } from '~/scripts/menu-book-tv/variants/kit/drinks/DrinksBox';
import { GroupedItems } from '~/scripts/menu-book-tv/variants/kit/item-list/GroupedItems';
import { SectionTitle } from '~/scripts/menu-book-tv/variants/kit/section-title/SectionTitle';

import type { OverflowSection } from './OverflowSection';

export function OverflowSectionView({
    className,
    section,
}: {
    className: string;
    section: OverflowSection;
}) {
    const labels = useLabels();
    if (section.compact) {
        return <DrinksBox items={section.items} title={section.title} />;
    }

    return (
        <div className={className}>
            <SectionTitle
                title={
                    section.continued
                        ? `${section.title} · ${labels.text(MenuLabel.Continued)}`
                        : section.title
                }
            />
            <GroupedItems items={section.items} />
        </div>
    );
}
