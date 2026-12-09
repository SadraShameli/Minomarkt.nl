<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Blocks\MenuBook;

enum GrillMenuField: string implements LayoutField
{
    case FrontEyebrow = 'grillmenu_front_eyebrow';
    case FrontTitle = 'grillmenu_front_title';
    case FrontIntro = 'grillmenu_front_intro';
    case FrontCategories = 'grillmenu_front_categories';
    case FrontPhoto = 'grillmenu_front_photo';
    case BackLeftCategories = 'grillmenu_back_left_categories';
    case BackMiddleCategories = 'grillmenu_back_middle_categories';
    case BackRightCategories = 'grillmenu_back_right_categories';
    case BackPhoto = 'grillmenu_back_photo';
    case Tagline = 'grillmenu_tagline';

    public function kind(): LayoutFieldKind
    {
        return match ($this) {
            self::FrontCategories, self::BackLeftCategories, self::BackMiddleCategories,
            self::BackRightCategories => LayoutFieldKind::Categories,
            self::FrontPhoto, self::BackPhoto => LayoutFieldKind::Products,
            default => LayoutFieldKind::Text,
        };
    }

    public function label(): string
    {
        return match ($this) {
            self::FrontEyebrow => 'Voorkant · Bovenregel',
            self::FrontTitle => 'Voorkant · Titel (leeg = categorienamen)',
            self::FrontIntro => 'Voorkant · Intro',
            self::FrontCategories => 'Voorkant · Categorieën (eerste in donker kader)',
            self::FrontPhoto => 'Voorkant · Foto naast laatste categorie (product)',
            self::BackLeftCategories => 'Achterkant · Linkerkolom categorieën',
            self::BackMiddleCategories => 'Achterkant · Middenkolom categorieën',
            self::BackRightCategories => 'Achterkant · Rechterkolom categorieën',
            self::BackPhoto => 'Achterkant · Uitgelichte foto (product)',
            self::Tagline => 'Achterkant · Slotregel',
        };
    }

    public function defaultValue(): string
    {
        return match ($this) {
            self::FrontEyebrow => 'Menukaart · Afhalen en bezorgen',
            self::FrontIntro => 'Elke dag vers bereid met 100% halal vlees en kip.',
            self::Tagline => '100% halal vlees · dagelijks vers bereid',
            default => '',
        };
    }
}
