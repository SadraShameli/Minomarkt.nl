export enum CremeList {
    SpecialCategories = 'creme_special_categories',
    SpecialPanelCategories = 'creme_special_panel_categories',
    ClassicCategories = 'creme_classic_categories',
    TrioOneLeftCategories = 'creme_trio_one_left_categories',
    TrioOneMiddleCategories = 'creme_trio_one_middle_categories',
    TrioOneRightCategories = 'creme_trio_one_right_categories',
    TrioTwoLeftCategories = 'creme_trio_two_left_categories',
    TrioTwoMiddleCategories = 'creme_trio_two_middle_categories',
    TrioTwoRightCategories = 'creme_trio_two_right_categories',
    TrioThreeLeftCategories = 'creme_trio_three_left_categories',
    TrioThreeMiddleCategories = 'creme_trio_three_middle_categories',
    TrioThreeRightCategories = 'creme_trio_three_right_categories',
    GrillLeftCategories = 'creme_grill_left_categories',
    GrillPanelProducts = 'creme_grill_panel_products',
    GrillPhotos = 'creme_grill_photos',
    GrillRightCategories = 'creme_grill_right_categories',
    GrillBoxProducts = 'creme_grill_box_products',
    SnacksLeftCategories = 'creme_snacks_left_categories',
    SnacksBoxProducts = 'creme_snacks_box_products',
    SnacksMiddleCategories = 'creme_snacks_middle_categories',
    SnacksPhotos = 'creme_snacks_photos',
    SnacksRightCategories = 'creme_snacks_right_categories',
    DrinksCategories = 'creme_drinks_categories',
}

export enum CremeText {
    SpecialTitle = 'creme_special_title',
    SpecialEyebrow = 'creme_special_eyebrow',
    SpecialPanelIntro = 'creme_special_panel_intro',
    ClassicTitle = 'creme_classic_title',
    ClassicEyebrow = 'creme_classic_eyebrow',
    TrioOneTitle = 'creme_trio_one_title',
    TrioOneEyebrow = 'creme_trio_one_eyebrow',
    TrioTwoTitle = 'creme_trio_two_title',
    TrioTwoEyebrow = 'creme_trio_two_eyebrow',
    TrioThreeTitle = 'creme_trio_three_title',
    TrioThreeEyebrow = 'creme_trio_three_eyebrow',
    GrillTitle = 'creme_grill_title',
    GrillEyebrow = 'creme_grill_eyebrow',
    GrillLeftIntro = 'creme_grill_left_intro',
    GrillPanelTitle = 'creme_grill_panel_title',
    GrillRightIntro = 'creme_grill_right_intro',
    GrillBoxTitle = 'creme_grill_box_title',
    GrillBoxNote = 'creme_grill_box_note',
    SnacksTitle = 'creme_snacks_title',
    SnacksEyebrow = 'creme_snacks_eyebrow',
    SnacksLeftIntro = 'creme_snacks_left_intro',
    SnacksBoxTitle = 'creme_snacks_box_title',
    SnacksMiddleIntro = 'creme_snacks_middle_intro',
    SnacksRightIntro = 'creme_snacks_right_intro',
    ExtraEyebrow = 'creme_extra_eyebrow',
}

export const TRIO_COLUMNS = [
    [
        CremeList.TrioOneLeftCategories,
        CremeList.TrioOneMiddleCategories,
        CremeList.TrioOneRightCategories,
    ],
    [
        CremeList.TrioTwoLeftCategories,
        CremeList.TrioTwoMiddleCategories,
        CremeList.TrioTwoRightCategories,
    ],
    [
        CremeList.TrioThreeLeftCategories,
        CremeList.TrioThreeMiddleCategories,
        CremeList.TrioThreeRightCategories,
    ],
] as const;

export const CATEGORY_LISTS: readonly CremeList[] = [
    CremeList.SpecialCategories,
    CremeList.SpecialPanelCategories,
    CremeList.ClassicCategories,
    ...TRIO_COLUMNS.flat(),
    CremeList.GrillLeftCategories,
    CremeList.GrillRightCategories,
    CremeList.SnacksLeftCategories,
    CremeList.SnacksMiddleCategories,
    CremeList.SnacksRightCategories,
];

export const BOXED_PRODUCT_LISTS: readonly CremeList[] = [
    CremeList.GrillPanelProducts,
    CremeList.GrillBoxProducts,
    CremeList.SnacksBoxProducts,
];
