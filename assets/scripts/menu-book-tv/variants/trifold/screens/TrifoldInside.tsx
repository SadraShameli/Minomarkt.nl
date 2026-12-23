import type { LayoutScreenProps } from '~/scripts/menu-book-tv/variants/LayoutScreenProps';
import type { InsideLayout } from '~/scripts/menu-book-tv/variants/trifold/InsideLayout';
import type { TrifoldConfig } from '~/scripts/menu-book-tv/variants/trifold/TrifoldConfig';

import {
    MenuItem,
    MenuLabel,
    OptionGroupLabel,
    PIZZA_FACT_GROUPS,
} from '~/scripts/menu-book-tv/menu';
import {
    TintBox,
    TintBoxLayout,
    ChipList,
    Facts,
    ItemList,
    Legend,
    InkPanel,
    KitSheet,
} from '~/scripts/menu-book-tv/variants/kit';
import {
    TrifoldList,
    TrifoldText,
} from '~/scripts/menu-book-tv/variants/trifold/TrifoldField';

import { InsideColumn } from './InsideColumn';

export function TrifoldInside({
    config,
    layout,
    menu,
}: LayoutScreenProps<TrifoldConfig> & { layout: InsideLayout }) {
    const left = config.list(TrifoldList.LeftCategories);
    const panelItems = menu.itemsById(
        config.list(TrifoldList.MiddlePanelProducts),
    );
    const glazes = MenuItem.optionLabels(panelItems, OptionGroupLabel.Glaze);
    const shared = {
        excluded: config.boxedProducts,
        menu,
    };

    return (
        <KitSheet className="mino-tv-trifold mino-tv-trifold--inside">
            <InsideColumn
                {...shared}
                {...layout.left}
                eyebrow={config.text(TrifoldText.LeftEyebrow)}
                title={config.text(TrifoldText.LeftTitle)}
            >
                <div className="mino-tv-trifold__closing">
                    <Facts
                        facts={menu.facts(left, PIZZA_FACT_GROUPS)}
                        note={config.text(TrifoldText.LeftNote)}
                    />
                    <Legend />
                </div>
            </InsideColumn>
            <InsideColumn
                {...shared}
                {...layout.middle}
                eyebrow={config.text(TrifoldText.MiddleEyebrow)}
                title={config.text(TrifoldText.MiddleTitle)}
            >
                {panelItems.length > 0 && (
                    <div className="mino-tv-trifold__closing">
                        <InkPanel
                            title={config.text(TrifoldText.MiddlePanelTitle)}
                        >
                            <ItemList items={panelItems} />
                            <ChipList
                                labels={glazes}
                                title={menu.labels.text(MenuLabel.ChooseGlaze)}
                            />
                        </InkPanel>
                    </div>
                )}
            </InsideColumn>
            <InsideColumn
                {...shared}
                afterFirst={
                    <TintBox
                        items={menu.itemsById(
                            config.list(TrifoldList.RightBoxProducts),
                        )}
                        layout={TintBoxLayout.Aside}
                        title={config.text(TrifoldText.RightBoxTitle)}
                    />
                }
                {...layout.right}
                eyebrow={config.text(TrifoldText.RightEyebrow)}
                title={config.text(TrifoldText.RightTitle)}
            />
        </KitSheet>
    );
}
