import type { ComponentType } from 'react';

import type { MenuItem } from '~/scripts/menu-book-tv/menu';
import type { CremeText } from '~/scripts/menu-book-tv/variants/creme/CremeField';
import type { CremeScreenProps } from '~/scripts/menu-book-tv/variants/creme/CremeScreenProps';

import {
    CremeBody,
    CremeScreen,
} from '~/scripts/menu-book-tv/variants/creme/components/CremeScreen';
import { CremeList } from '~/scripts/menu-book-tv/variants/creme/CremeField';
import {
    DrinksBox,
    FillerPhoto,
    GroupedItems,
    Legend,
    SectionTitle,
} from '~/scripts/menu-book-tv/variants/kit';

export interface TrioFields {
    eyebrow: CremeText;
    columns: readonly CremeList[];
}

function ColumnPhoto({ item }: { item: MenuItem | null }) {
    return item && <FillerPhoto item={item} />;
}

export function TrioScreen({
    config,
    fields,
    menu,
    title,
}: CremeScreenProps & { fields: TrioFields }) {
    const drinks = new Set(config.list(CremeList.DrinksCategories));
    const filled = fields.columns.filter((field) =>
        config
            .list(field)
            .some(
                (categoryId) =>
                    menu.items([categoryId], config.boxedProducts).length > 0,
            ),
    );
    const dishes = (field: CremeList) =>
        config.list(field).filter((id) => !drinks.has(id));
    const shown = new Set<number>();
    const photos = new Map(
        filled.map((field) => {
            const own = dishes(field);
            const photo = menu.firstWithImage(
                own.length > 0 ? own : filled.flatMap(dishes),
                shown,
            );
            if (photo !== null) {
                shown.add(photo.id);
            }

            return [field, photo];
        }),
    );

    return (
        <CremeScreen
            body={CremeBody.Columns}
            subtitle={config.text(fields.eyebrow)}
            menu={menu}
            title={title}
        >
            {filled.map((field, index) => (
                <section
                    className="mino-tv-creme__column mino-tv-creme__column--sections"
                    data-mino-tv-fit-column
                    key={field}
                >
                    {config.list(field).map((categoryId) => {
                        const items = menu.items(
                            [categoryId],
                            config.boxedProducts,
                        );
                        if (items.length === 0) {
                            return null;
                        }
                        if (drinks.has(categoryId)) {
                            return (
                                <DrinksBox
                                    items={items}
                                    key={categoryId}
                                    title={menu.title([categoryId])}
                                />
                            );
                        }
                        return (
                            <div
                                className="mino-tv-creme__section"
                                key={categoryId}
                            >
                                <SectionTitle
                                    title={menu.title([categoryId])}
                                />
                                <GroupedItems items={items} />
                            </div>
                        );
                    })}
                    <ColumnPhoto item={photos.get(field) ?? null} />
                    {index === filled.length - 1 && <Legend footer />}
                </section>
            ))}
        </CremeScreen>
    );
}

export function trioScreen(
    fields: TrioFields,
): ComponentType<CremeScreenProps> {
    return function Trio(props: CremeScreenProps) {
        return <TrioScreen {...props} fields={fields} />;
    };
}
