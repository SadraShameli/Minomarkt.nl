import type { LayoutScreenProps } from '~/scripts/menu-book-tv/variants/LayoutScreenProps';
import type { TableConfig } from '~/scripts/menu-book-tv/variants/table/TableConfig';

import {
    MenuItem,
    MenuLabel,
    OptionGroupLabel,
} from '~/scripts/menu-book-tv/menu';
import {
    Box,
    ChipList,
    ItemList,
    ItemVariant,
    PhotoCaption,
    ProductPhoto,
    HalalSeal,
    SectionTitle,
    KitSheet,
} from '~/scripts/menu-book-tv/variants/kit';
import {
    TableList,
    TableText,
} from '~/scripts/menu-book-tv/variants/table/TableField';

import { TableFooter } from './TableFooter';

export function TableGrill({ config, menu }: LayoutScreenProps<TableConfig>) {
    const categories = config.list(TableList.GrillCategories);
    const [photo = null] = menu.itemsById(config.list(TableList.GrillPhoto));
    const boxItems = menu.itemsById(config.list(TableList.GrillBoxProducts));
    const glazes = MenuItem.optionLabels(boxItems, OptionGroupLabel.Glaze);

    return (
        <KitSheet className="mino-tv-table">
            <div className="mino-tv-table__top">
                <img
                    alt={menu.labels.text(MenuLabel.LogoAlt)}
                    className="mino-tv-table__logo"
                    src={menu.settings.logo}
                />
                <HalalSeal className="mino-tv-table__seal" />
            </div>
            <h1 className="mino-tv-table__title mino-tv-table__title--large">
                {config.text(TableText.GrillTitle)}{' '}
                <span className="mino-tv-table__accent">
                    {config.text(TableText.GrillAccent)}
                </span>
            </h1>
            <ProductPhoto
                caption
                captionStyle={PhotoCaption.Tag}
                className="mino-tv-table__banner"
                item={photo}
                rounded
            />
            <div className="mino-tv-table__body" data-mino-tv-fit-column>
                <SectionTitle
                    aside={config.text(TableText.GrillAside)}
                    title={menu.title(categories)}
                />
                <ItemList
                    items={menu.items(categories, config.boxedProducts)}
                    variant={ItemVariant.Uppercase}
                />
                {boxItems.length > 0 && (
                    <Box raised>
                        <ItemList
                            items={boxItems}
                            variant={ItemVariant.Uppercase}
                        />
                        <ChipList
                            inline
                            labels={glazes}
                            title={OptionGroupLabel.Glaze}
                        />
                    </Box>
                )}
            </div>
            <TableFooter menu={menu} />
        </KitSheet>
    );
}
