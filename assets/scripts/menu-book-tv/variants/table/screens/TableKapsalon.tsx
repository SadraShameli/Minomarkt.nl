import type { LayoutScreenProps } from '~/scripts/menu-book-tv/variants/LayoutScreenProps';
import type { TableConfig } from '~/scripts/menu-book-tv/variants/table/TableConfig';

import { MenuItem } from '~/scripts/menu-book-tv/menu';
import {
    TintBox,
    TintBoxLayout,
    CategoryGroups,
    DrinksBox,
    Eyebrow,
    ItemList,
    ProductPhoto,
    SectionTitle,
    SizeHeader,
    KitSheet,
} from '~/scripts/menu-book-tv/variants/kit';
import {
    TableList,
    TableText,
} from '~/scripts/menu-book-tv/variants/table/TableField';

import { TableFooter } from './TableFooter';

function half(items: readonly MenuItem[]): number {
    return Math.ceil(items.length / 2);
}

export function TableKapsalon({
    config,
    menu,
}: LayoutScreenProps<TableConfig>) {
    const main = config.list(TableList.KapsalonCategories);
    const second = config.list(TableList.SecondCategories);
    const drinks = config.list(TableList.DrinksCategories);
    const [photo = null] = menu.itemsById(config.list(TableList.KapsalonPhoto));
    const title = config.text(TableText.KapsalonTitle) || menu.firstName(main);

    return (
        <KitSheet className="mino-tv-table">
            <div className="mino-tv-table__head">
                <div className="mino-tv-table__heading">
                    <Eyebrow text={config.text(TableText.KapsalonEyebrow)} />
                    <h1 className="mino-tv-table__title">{title}</h1>
                </div>
                <ProductPhoto
                    className="mino-tv-table__thumb"
                    item={photo}
                    rounded
                />
            </div>
            <div className="mino-tv-table__body" data-mino-tv-fit-column>
                <CategoryGroups
                    afterFirst={
                        <TintBox
                            items={menu.itemsById(
                                config.list(TableList.KapsalonBoxProducts),
                            )}
                            layout={TintBoxLayout.Aside}
                            raised
                            title={config.text(TableText.KapsalonBoxTitle)}
                        />
                    }
                    categoryIds={main}
                    excluded={config.boxedProducts}
                    hiddenLabel={title}
                    menu={menu}
                />
                {second.length > 0 && (
                    <div className="mino-tv-table__group">
                        <SectionTitle title={menu.title(second)} />
                        {MenuItem.sizeGroups(
                            menu.items(second, config.boxedProducts),
                        ).map((group) =>
                            group.columns.length > 0 ? (
                                <div key={group.columns.join('|')}>
                                    <SizeHeader columns={group.columns} ruled />
                                    <ItemList
                                        columns={group.columns}
                                        items={group.items}
                                    />
                                </div>
                            ) : (
                                <div className="mino-tv-table__split" key="">
                                    {[
                                        group.items.slice(0, half(group.items)),
                                        group.items.slice(half(group.items)),
                                    ].map((items, index) => (
                                        <ItemList items={items} key={index} />
                                    ))}
                                </div>
                            ),
                        )}
                    </div>
                )}
                <DrinksBox
                    className="mino-tv-table__drinks"
                    items={menu.items(drinks)}
                    title={menu.title(drinks)}
                />
            </div>
            <TableFooter menu={menu} withLogo />
        </KitSheet>
    );
}
