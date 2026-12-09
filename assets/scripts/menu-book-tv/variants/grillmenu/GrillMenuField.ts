export enum GrillMenuList {
    FrontCategories = 'grillmenu_front_categories',
    FrontPhoto = 'grillmenu_front_photo',
    BackLeftCategories = 'grillmenu_back_left_categories',
    BackMiddleCategories = 'grillmenu_back_middle_categories',
    BackRightCategories = 'grillmenu_back_right_categories',
    BackPhoto = 'grillmenu_back_photo',
}

export enum GrillMenuText {
    FrontEyebrow = 'grillmenu_front_eyebrow',
    FrontTitle = 'grillmenu_front_title',
    FrontIntro = 'grillmenu_front_intro',
    Tagline = 'grillmenu_tagline',
}

export const BACK_COLUMNS: readonly GrillMenuList[] = [
    GrillMenuList.BackLeftCategories,
    GrillMenuList.BackMiddleCategories,
    GrillMenuList.BackRightCategories,
];
