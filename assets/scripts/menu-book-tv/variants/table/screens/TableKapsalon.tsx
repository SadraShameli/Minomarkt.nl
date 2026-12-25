import type { MenuItem } from '~/scripts/menu-book-tv/menu';
import type { LayoutScreenProps } from '~/scripts/menu-book-tv/variants/LayoutScreenProps';
import type { TableConfig } from '~/scripts/menu-book-tv/variants/table/TableConfig';

import {
    TintBox,
    TintBoxLayout,
    CategoryGroups,
    DrinksBox,
    GroupedItems,
    ProductPhoto,
    SectionTitle,
    KitSheet,
    Subtitle,
} from '~/scripts/menu-book-tv/variants/kit';
import {
    TableList,
    TableText,
} from '~/scripts/menu-book-tv/variants/table/TableField';

import { TableFooter } from './TableFooter';

function splitItems(items: readonly MenuItem[]): MenuItem[][] {
    const single = items.filter(({ sizes }) => sizes.length === 0);
    const sized = items.filter(({ sizes }) => sizes.length > 0);
    const half = Math.ceil(single.length / 2);

    return [single.slice(0, half), [...single.slice(half), ...sized]];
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
                    <h1 className="mino-tv-table__title">{title}</h1>
                    <Subtitle text={config.text(TableText.KapsalonEyebrow)} />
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
                        <div className="mino-tv-table__split">
                            {splitItems(
                                menu.items(second, config.boxedProducts),
                            ).map((items, index) => (
                                <div key={index}>
                                    <GroupedItems items={items} />
                                </div>
                            ))}
                        </div>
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
