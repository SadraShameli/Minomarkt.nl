import type { ComponentType } from 'react';

import type { CremeText } from '~/scripts/menu-book-tv/variants/creme/CremeField';
import type { CremeScreenProps } from '~/scripts/menu-book-tv/variants/creme/CremeScreenProps';

import { MenuItem } from '~/scripts/menu-book-tv/menu';
import {
    CremeBody,
    CremeScreen,
} from '~/scripts/menu-book-tv/variants/creme/components/CremeScreen';
import { FillerPhoto } from '~/scripts/menu-book-tv/variants/creme/components/FillerPhoto';
import { CremeList } from '~/scripts/menu-book-tv/variants/creme/CremeField';
import {
    DrinksBox,
    ItemList,
    Legend,
    SectionTitle,
    SizeHeader,
} from '~/scripts/menu-book-tv/variants/kit';

export interface TrioFields {
    eyebrow: CremeText;
    columns: readonly CremeList[];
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
    const photo = menu.firstWithImage(
        filled.flatMap((field) =>
            config.list(field).filter((id) => !drinks.has(id)),
        ),
    );

    return (
        <CremeScreen
            body={CremeBody.Columns}
            eyebrow={config.text(fields.eyebrow)}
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
                        const sizes = MenuItem.sizeColumns(items);
                        return (
                            <div
                                className="mino-tv-creme__section"
                                key={categoryId}
                            >
                                <SectionTitle
                                    title={menu.title([categoryId])}
                                />
                                {sizes.length > 0 && (
                                    <SizeHeader columns={sizes} />
                                )}
                                <ItemList columns={sizes} items={items} />
                            </div>
                        );
                    })}
                    {photo !== null &&
                        config.list(field).every((id) => drinks.has(id)) && (
                            <FillerPhoto item={photo} />
                        )}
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
