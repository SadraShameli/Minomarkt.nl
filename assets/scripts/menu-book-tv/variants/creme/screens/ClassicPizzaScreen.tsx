import type { CremeScreenProps } from '~/scripts/menu-book-tv/variants/creme/CremeScreenProps';

import { OptionGroupLabel } from '~/scripts/menu-book-tv/menu';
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
    FillerPhoto,
    ItemVariant,
    Legend,
} from '~/scripts/menu-book-tv/variants/kit';

import { kindUnits, spreadKinds } from './spreadKinds';

const PIZZA_COLUMNS = 3;

export function ClassicPizzaScreen({ config, menu, title }: CremeScreenProps) {
    const categories = config.list(CremeList.ClassicCategories);
    const kinds = menu.categoriesById(categories).map((category) => ({
        id: category.id,
        units: kindUnits(menu.items([category.id], config.boxedProducts)),
    }));
    const columns = spreadKinds(kinds, PIZZA_COLUMNS);
    const hero = menu.firstWithImage(categories);
    const photoOf = (categoryIds: readonly number[]) =>
        menu.firstWithImage(
            categoryIds,
            new Set(hero === null ? [] : [hero.id]),
        );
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
            subtitle={config.text(CremeText.ClassicEyebrow)}
            menu={menu}
            photo={hero}
            title={title}
        >
            {columns.map((categoryIds, index) => (
                <div
                    className="mino-tv-creme__column"
                    data-mino-tv-fit-column
                    key={index}
                >
                    <div className="mino-tv-creme__note">{header(index)}</div>
                    <CategoryGroups
                        categoryIds={categoryIds}
                        excluded={config.boxedProducts}
                        menu={menu}
                        variant={ItemVariant.Large}
                    />
                    <FillerPhoto item={photoOf(categoryIds)} />
                </div>
            ))}
        </CremeScreen>
    );
}
