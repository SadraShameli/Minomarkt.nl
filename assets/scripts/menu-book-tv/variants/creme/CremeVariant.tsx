import type { ComponentType } from 'react';

import type { MenuDesign, MenuIndex } from '~/scripts/menu-book-tv/menu';
import type { ComposedScreen } from '~/scripts/menu-book-tv/variants/ComposedVariant';

import { ScreenFormat } from '~/scripts/menu-book-tv/format';
import { MenuVariantKey } from '~/scripts/menu-book-tv/menu';
import { ComposedVariant } from '~/scripts/menu-book-tv/variants/ComposedVariant';
import {
    OverflowKey,
    OverflowKind,
    overflowPages,
} from '~/scripts/menu-book-tv/variants/kit';

import type { CremeScreenProps } from './CremeScreenProps';

import { CremeConfig } from './CremeConfig';
import { CremeList, CremeText } from './CremeField';
import { ExtraScreen } from './extras/ExtraScreen';
import { ClassicPizzaScreen } from './screens/ClassicPizzaScreen';
import { GrillScreen } from './screens/GrillScreen';
import { SnacksScreen } from './screens/SnacksScreen';
import { SpecialPizzaScreen } from './screens/SpecialPizzaScreen';
import { trioScreen, type TrioFields } from './screens/TrioScreen';

interface DesignedScreen {
    key: string;
    titleField: CremeText;
    categoryFields: readonly CremeList[];
    productFields: readonly CremeList[];
    Component: ComponentType<CremeScreenProps>;
}

const TRIO_ONE: TrioFields = {
    eyebrow: CremeText.TrioOneEyebrow,
    columns: [
        CremeList.TrioOneLeftCategories,
        CremeList.TrioOneMiddleCategories,
        CremeList.TrioOneRightCategories,
    ],
};

const TRIO_TWO: TrioFields = {
    eyebrow: CremeText.TrioTwoEyebrow,
    columns: [
        CremeList.TrioTwoLeftCategories,
        CremeList.TrioTwoMiddleCategories,
        CremeList.TrioTwoRightCategories,
    ],
};

const TRIO_THREE: TrioFields = {
    eyebrow: CremeText.TrioThreeEyebrow,
    columns: [
        CremeList.TrioThreeLeftCategories,
        CremeList.TrioThreeMiddleCategories,
        CremeList.TrioThreeRightCategories,
    ],
};

const DESIGNED_SCREENS: readonly DesignedScreen[] = [
    {
        key: 'speciale-pizzas',
        titleField: CremeText.SpecialTitle,
        categoryFields: [
            CremeList.SpecialCategories,
            CremeList.SpecialPanelCategories,
        ],
        productFields: [],
        Component: SpecialPizzaScreen,
    },
    {
        key: 'klassieke-pizzas',
        titleField: CremeText.ClassicTitle,
        categoryFields: [CremeList.ClassicCategories],
        productFields: [],
        Component: ClassicPizzaScreen,
    },
    {
        key: 'scherm-3',
        titleField: CremeText.TrioOneTitle,
        categoryFields: TRIO_ONE.columns,
        productFields: [],
        Component: trioScreen(TRIO_ONE),
    },
    {
        key: 'scherm-4',
        titleField: CremeText.TrioTwoTitle,
        categoryFields: TRIO_TWO.columns,
        productFields: [],
        Component: trioScreen(TRIO_TWO),
    },
    {
        key: 'scherm-5',
        titleField: CremeText.TrioThreeTitle,
        categoryFields: TRIO_THREE.columns,
        productFields: [],
        Component: trioScreen(TRIO_THREE),
    },
    {
        key: 'grill',
        titleField: CremeText.GrillTitle,
        categoryFields: [
            CremeList.GrillLeftCategories,
            CremeList.GrillRightCategories,
        ],
        productFields: [
            CremeList.GrillPanelProducts,
            CremeList.GrillBoxProducts,
        ],
        Component: GrillScreen,
    },
    {
        key: 'snacks',
        titleField: CremeText.SnacksTitle,
        categoryFields: [
            CremeList.SnacksLeftCategories,
            CremeList.SnacksMiddleCategories,
            CremeList.SnacksRightCategories,
        ],
        productFields: [CremeList.SnacksBoxProducts],
        Component: SnacksScreen,
    },
];

export class CremeVariant extends ComposedVariant<CremeConfig> {
    readonly key = MenuVariantKey.Creme;

    readonly format = ScreenFormat.Tv;

    protected config(design: MenuDesign): CremeConfig {
        return new CremeConfig(design.values);
    }

    protected screens(
        menu: MenuIndex,
        config: CremeConfig,
    ): readonly ComposedScreen[] {
        return this.designedScreens(menu, config);
    }

    private designedScreens(
        menu: MenuIndex,
        config: CremeConfig,
    ): ComposedScreen[] {
        return DESIGNED_SCREENS.flatMap(
            ({ categoryFields, Component, key, productFields, titleField }) => {
                const categories = categoryFields.flatMap((field) =>
                    config.list(field),
                );
                const products = productFields.flatMap((field) =>
                    config.list(field),
                );
                if (
                    menu.items(categories).length === 0 &&
                    menu.itemsById(products).length === 0
                ) {
                    return [];
                }

                const title = config.text(titleField) || menu.title(categories);

                return [
                    {
                        key,
                        title,
                        content: (
                            <Component
                                config={config}
                                menu={menu}
                                title={title}
                            />
                        ),
                    },
                ];
            },
        );
    }

    protected override leftoverScreens(
        menu: MenuIndex,
        config: CremeConfig,
    ): readonly ComposedScreen[] {
        const drinks = new Set(config.list(CremeList.DrinksCategories));

        return overflowPages(menu, config, this.format, drinks).map(
            (page, index) => {
                const title = menu.title(page.categoryIds);
                const photo = menu.firstWithImage(
                    page.categoryIds.filter((id) => !drinks.has(id)),
                );

                return {
                    key: OverflowKey.of(OverflowKind.Extra, index),
                    title,
                    content: (
                        <ExtraScreen
                            columns={page.columns}
                            config={config}
                            menu={menu}
                            photo={photo}
                            title={title}
                        />
                    ),
                };
            },
        );
    }
}
