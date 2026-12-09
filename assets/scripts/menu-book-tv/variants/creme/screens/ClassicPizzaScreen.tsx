import type { CremeScreenProps } from '~/scripts/menu-book-tv/variants/creme/CremeScreenProps';

import { MenuItem, OptionGroupLabel } from '~/scripts/menu-book-tv/menu';
import {
    CremeBody,
    CremeScreen,
} from '~/scripts/menu-book-tv/variants/creme/components/CremeScreen';
import {
    CremeList,
    CremeText,
} from '~/scripts/menu-book-tv/variants/creme/CremeField';
import {
    CategoryGroups,
    Facts,
    ItemVariant,
    Legend,
    SizeHeader,
} from '~/scripts/menu-book-tv/variants/kit';

const PIZZA_COLUMNS = 3;
const MIN_SPLIT = 2;

interface PizzaSegment {
    id: number;
    items: MenuItem[];
}

function splitColumns(
    groups: readonly PizzaSegment[],
    count: number,
): PizzaSegment[][] {
    const rows = groups.reduce((sum, group) => sum + group.items.length + 1, 0);
    const target = Math.ceil(rows / count);
    const columns: PizzaSegment[][] = [];
    let current: PizzaSegment[] = [];
    let used = 0;
    const close = (): void => {
        if (current.length > 0) {
            columns.push(current);
        }
        current = [];
        used = 0;
    };
    for (const group of groups) {
        let remaining = group.items;
        while (remaining.length > 0) {
            const space = target - used - 1;
            const last = columns.length === count - 1;
            if (last || space >= remaining.length) {
                current.push({ id: group.id, items: remaining });
                used += remaining.length + 1;
                remaining = [];
            } else if (
                space >= MIN_SPLIT &&
                remaining.length - space >= MIN_SPLIT
            ) {
                current.push({
                    id: group.id,
                    items: remaining.slice(0, space),
                });
                remaining = remaining.slice(space);
                close();
            } else if (current.length === 0) {
                current.push({ id: group.id, items: remaining });
                used += remaining.length + 1;
                remaining = [];
            } else {
                close();
            }
        }
    }
    close();
    return columns;
}

export function ClassicPizzaScreen({ config, menu, title }: CremeScreenProps) {
    const categories = config.list(CremeList.ClassicCategories);
    const groups = menu
        .categoriesById(categories)
        .map((category) => ({
            id: category.id,
            items: menu.items([category.id], config.boxedProducts),
        }))
        .filter((group) => group.items.length > 0);
    const columns = splitColumns(groups, PIZZA_COLUMNS);
    const header = (index: number) => {
        if (index === 0) {
            return <Legend />;
        }
        if (index === columns.length - 1) {
            return (
                <Facts
                    facts={menu.facts(categories, [OptionGroupLabel.Style])}
                    inline
                />
            );
        }
        return null;
    };

    return (
        <CremeScreen
            body={CremeBody.Columns}
            compact
            eyebrow={config.text(CremeText.ClassicEyebrow)}
            menu={menu}
            photo={menu.firstWithImage(categories)}
            title={title}
        >
            {columns.map((segments, index) => (
                <div
                    className="mino-tv-creme__column"
                    data-mino-tv-fit-column
                    key={index}
                >
                    <SizeHeader columns={[]}>{header(index)}</SizeHeader>
                    <CategoryGroups
                        categoryIds={segments.map((segment) => segment.id)}
                        excluded={config.boxedProducts}
                        itemsOf={(categoryId) =>
                            segments.find(
                                (segment) => segment.id === categoryId,
                            )?.items ?? []
                        }
                        menu={menu}
                        variant={ItemVariant.Large}
                    />
                </div>
            ))}
        </CremeScreen>
    );
}
