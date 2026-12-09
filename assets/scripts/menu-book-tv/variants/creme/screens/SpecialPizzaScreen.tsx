import type { CremeScreenProps } from '~/scripts/menu-book-tv/variants/creme/CremeScreenProps';

import { MenuItem, PIZZA_FACT_GROUPS } from '~/scripts/menu-book-tv/menu';
import {
    CremeBody,
    CremeScreen,
} from '~/scripts/menu-book-tv/variants/creme/components/CremeScreen';
import {
    CremeList,
    CremeText,
} from '~/scripts/menu-book-tv/variants/creme/CremeField';
import {
    Facts,
    ItemList,
    ItemVariant,
    Legend,
    InkPanel,
    PhotoCaption,
    ProductPhoto,
    SizeHeader,
} from '~/scripts/menu-book-tv/variants/kit';

export function SpecialPizzaScreen({ config, menu, title }: CremeScreenProps) {
    const main = config.list(CremeList.SpecialCategories);
    const panel = config.list(CremeList.SpecialPanelCategories);
    const items = menu.items(main, config.boxedProducts);
    const panelItems = menu.items(panel, config.boxedProducts);
    const columns = MenuItem.sizeColumns(items);
    const factSources = [...main, ...config.list(CremeList.ClassicCategories)];
    const hero = menu.firstWithImage(main);
    const filler = menu.firstWithImage(
        main,
        new Set(hero === null ? [] : [hero.id]),
    );

    return (
        <CremeScreen
            body={CremeBody.Feature}
            eyebrow={config.text(CremeText.SpecialEyebrow)}
            menu={menu}
            photo={hero}
            title={title}
        >
            <div className="mino-tv-creme__column" data-mino-tv-fit-column>
                <SizeHeader columns={columns}>
                    <Legend />
                </SizeHeader>
                <ItemList
                    columns={columns}
                    items={items}
                    fill
                    variant={ItemVariant.Large}
                />
            </div>
            <div
                className="mino-tv-creme__column mino-tv-creme__column--stack"
                data-mino-tv-fit-column
            >
                {panelItems.length > 0 && (
                    <InkPanel
                        intro={config.text(CremeText.SpecialPanelIntro)}
                        photo={
                            <ProductPhoto
                                className="mino-tv-creme__photo--panel"
                                item={menu.firstWithImage(panel)}
                            />
                        }
                        title={menu.title(panel)}
                    >
                        <ItemList items={panelItems} />
                    </InkPanel>
                )}
                {panelItems.length === 0 && filler && (
                    <div className="mino-tv-creme__filler">
                        <ProductPhoto
                            caption
                            captionStyle={PhotoCaption.Tag}
                            className="mino-tv-creme__filler-photo"
                            item={filler}
                            rounded
                        />
                    </div>
                )}
                <Facts facts={menu.facts(factSources, PIZZA_FACT_GROUPS)} />
            </div>
        </CremeScreen>
    );
}
