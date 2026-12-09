import type { CremeScreenProps } from '~/scripts/menu-book-tv/variants/creme/CremeScreenProps';

import {
    MenuItem,
    MenuLabel,
    OptionGroupLabel,
} from '~/scripts/menu-book-tv/menu';
import {
    CremeBody,
    CremeScreen,
} from '~/scripts/menu-book-tv/variants/creme/components/CremeScreen';
import {
    PhotoPair,
    PhotoPairLayout,
} from '~/scripts/menu-book-tv/variants/creme/components/PhotoPair';
import {
    CremeList,
    CremeText,
} from '~/scripts/menu-book-tv/variants/creme/CremeField';
import {
    TintBox,
    TintBoxLayout,
    ChipList,
    ItemList,
    Legend,
    InkPanel,
    SectionTitle,
    SizeHeader,
} from '~/scripts/menu-book-tv/variants/kit';

export function GrillScreen({ config, menu, title }: CremeScreenProps) {
    const left = config.list(CremeList.GrillLeftCategories);
    const right = config.list(CremeList.GrillRightCategories);
    const panelItems = menu.itemsById(
        config.list(CremeList.GrillPanelProducts),
    );
    const [firstPhoto = null, secondPhoto = null] = menu.itemsById(
        config.list(CremeList.GrillPhotos),
    );
    const rightItems = menu.items(right, config.boxedProducts);
    const rightColumns = MenuItem.sizeColumns(rightItems);
    const glazes = MenuItem.optionLabels(panelItems, OptionGroupLabel.Glaze);

    return (
        <CremeScreen
            body={CremeBody.Grill}
            eyebrow={config.text(CremeText.GrillEyebrow)}
            menu={menu}
            title={title}
        >
            <section className="mino-tv-creme__column" data-mino-tv-fit-column>
                <SectionTitle
                    intro={config.text(CremeText.GrillLeftIntro)}
                    title={menu.title(left)}
                />
                <ItemList items={menu.items(left, config.boxedProducts)} />
            </section>
            <section
                className="mino-tv-creme__column mino-tv-creme__column--panels"
                data-mino-tv-fit-column
            >
                {panelItems.length > 0 && (
                    <InkPanel title={config.text(CremeText.GrillPanelTitle)}>
                        <ItemList items={panelItems} />
                        <ChipList
                            labels={glazes}
                            title={menu.labels.text(MenuLabel.ChooseGlaze)}
                        />
                    </InkPanel>
                )}
                <PhotoPair
                    first={firstPhoto}
                    layout={PhotoPairLayout.Staggered}
                    second={secondPhoto}
                />
            </section>
            <section className="mino-tv-creme__column" data-mino-tv-fit-column>
                <SectionTitle
                    intro={config.text(CremeText.GrillRightIntro)}
                    title={menu.title(right)}
                />
                {rightColumns.length > 0 && (
                    <SizeHeader columns={rightColumns} />
                )}
                <ItemList columns={rightColumns} items={rightItems} />
                <TintBox
                    layout={TintBoxLayout.Aside}
                    items={menu.itemsById(
                        config.list(CremeList.GrillBoxProducts),
                    )}
                    note={config.text(CremeText.GrillBoxNote)}
                    title={config.text(CremeText.GrillBoxTitle)}
                />
                <Legend footer />
            </section>
        </CremeScreen>
    );
}
