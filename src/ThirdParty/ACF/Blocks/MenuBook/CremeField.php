<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Blocks\MenuBook;

enum CremeField: string implements LayoutField
{
    case SpecialTitle = 'creme_special_title';
    case SpecialEyebrow = 'creme_special_eyebrow';
    case SpecialCategories = 'creme_special_categories';
    case SpecialPanelCategories = 'creme_special_panel_categories';
    case SpecialPanelIntro = 'creme_special_panel_intro';
    case ClassicTitle = 'creme_classic_title';
    case ClassicEyebrow = 'creme_classic_eyebrow';
    case ClassicCategories = 'creme_classic_categories';
    case TrioOneTitle = 'creme_trio_one_title';
    case TrioOneEyebrow = 'creme_trio_one_eyebrow';
    case TrioOneLeftCategories = 'creme_trio_one_left_categories';
    case TrioOneMiddleCategories = 'creme_trio_one_middle_categories';
    case TrioOneRightCategories = 'creme_trio_one_right_categories';
    case TrioTwoTitle = 'creme_trio_two_title';
    case TrioTwoEyebrow = 'creme_trio_two_eyebrow';
    case TrioTwoLeftCategories = 'creme_trio_two_left_categories';
    case TrioTwoMiddleCategories = 'creme_trio_two_middle_categories';
    case TrioTwoRightCategories = 'creme_trio_two_right_categories';
    case TrioThreeTitle = 'creme_trio_three_title';
    case TrioThreeEyebrow = 'creme_trio_three_eyebrow';
    case TrioThreeLeftCategories = 'creme_trio_three_left_categories';
    case TrioThreeMiddleCategories = 'creme_trio_three_middle_categories';
    case TrioThreeRightCategories = 'creme_trio_three_right_categories';
    case GrillTitle = 'creme_grill_title';
    case GrillEyebrow = 'creme_grill_eyebrow';
    case GrillLeftCategories = 'creme_grill_left_categories';
    case GrillLeftIntro = 'creme_grill_left_intro';
    case GrillPanelTitle = 'creme_grill_panel_title';
    case GrillPanelProducts = 'creme_grill_panel_products';
    case GrillPhotos = 'creme_grill_photos';
    case GrillRightCategories = 'creme_grill_right_categories';
    case GrillRightIntro = 'creme_grill_right_intro';
    case GrillBoxTitle = 'creme_grill_box_title';
    case GrillBoxNote = 'creme_grill_box_note';
    case GrillBoxProducts = 'creme_grill_box_products';
    case SnacksTitle = 'creme_snacks_title';
    case SnacksEyebrow = 'creme_snacks_eyebrow';
    case SnacksLeftCategories = 'creme_snacks_left_categories';
    case SnacksLeftIntro = 'creme_snacks_left_intro';
    case SnacksBoxTitle = 'creme_snacks_box_title';
    case SnacksBoxProducts = 'creme_snacks_box_products';
    case SnacksMiddleCategories = 'creme_snacks_middle_categories';
    case SnacksMiddleIntro = 'creme_snacks_middle_intro';
    case SnacksPhotos = 'creme_snacks_photos';
    case SnacksRightCategories = 'creme_snacks_right_categories';
    case SnacksRightIntro = 'creme_snacks_right_intro';
    case ExtraEyebrow = 'creme_extra_eyebrow';
    case DrinksCategories = 'creme_drinks_categories';

    public function kind(): LayoutFieldKind
    {
        return match ($this) {
            self::SpecialCategories, self::SpecialPanelCategories, self::ClassicCategories,
            self::TrioOneLeftCategories, self::TrioOneMiddleCategories, self::TrioOneRightCategories,
            self::TrioTwoLeftCategories, self::TrioTwoMiddleCategories, self::TrioTwoRightCategories,
            self::TrioThreeLeftCategories, self::TrioThreeMiddleCategories, self::TrioThreeRightCategories,
            self::GrillLeftCategories, self::GrillRightCategories,
            self::SnacksLeftCategories, self::SnacksMiddleCategories, self::SnacksRightCategories,
            self::DrinksCategories => LayoutFieldKind::Categories,
            self::GrillPanelProducts, self::GrillPhotos, self::GrillBoxProducts,
            self::SnacksBoxProducts, self::SnacksPhotos => LayoutFieldKind::Products,
            default => LayoutFieldKind::Text,
        };
    }

    public function label(): string
    {
        return match ($this) {
            self::SpecialTitle => 'Scherm 1 · Titel (leeg = categorienamen)',
            self::SpecialEyebrow => 'Scherm 1 · Bovenregel',
            self::SpecialCategories => 'Scherm 1 · Hoofdlijst categorieën',
            self::SpecialPanelCategories => 'Scherm 1 · Donker paneel categorieën',
            self::SpecialPanelIntro => 'Scherm 1 · Donker paneel intro',
            self::ClassicTitle => 'Scherm 2 · Titel (leeg = categorienamen)',
            self::ClassicEyebrow => 'Scherm 2 · Bovenregel',
            self::ClassicCategories => 'Scherm 2 · Categorieën (twee kolommen)',
            self::TrioOneTitle => 'Scherm 3 · Titel (leeg = categorienamen)',
            self::TrioOneEyebrow => 'Scherm 3 · Bovenregel',
            self::TrioOneLeftCategories => 'Scherm 3 · Linkerkolom categorieën',
            self::TrioOneMiddleCategories => 'Scherm 3 · Middenkolom categorieën',
            self::TrioOneRightCategories => 'Scherm 3 · Rechterkolom categorieën',
            self::TrioTwoTitle => 'Scherm 4 · Titel (leeg = categorienamen)',
            self::TrioTwoEyebrow => 'Scherm 4 · Bovenregel',
            self::TrioTwoLeftCategories => 'Scherm 4 · Linkerkolom categorieën',
            self::TrioTwoMiddleCategories => 'Scherm 4 · Middenkolom categorieën',
            self::TrioTwoRightCategories => 'Scherm 4 · Rechterkolom categorieën',
            self::TrioThreeTitle => 'Scherm 5 · Titel (leeg = categorienamen)',
            self::TrioThreeEyebrow => 'Scherm 5 · Bovenregel',
            self::TrioThreeLeftCategories => 'Scherm 5 · Linkerkolom categorieën',
            self::TrioThreeMiddleCategories => 'Scherm 5 · Middenkolom categorieën',
            self::TrioThreeRightCategories => 'Scherm 5 · Rechterkolom categorieën',
            self::GrillTitle => 'Grillscherm · Titel (leeg = categorienamen)',
            self::GrillEyebrow => 'Grillscherm · Bovenregel',
            self::GrillLeftCategories => 'Grillscherm · Linkerkolom categorieën',
            self::GrillLeftIntro => 'Grillscherm · Linkerkolom intro',
            self::GrillPanelTitle => 'Grillscherm · Donker paneel titel',
            self::GrillPanelProducts => 'Grillscherm · Donker paneel producten',
            self::GrillPhotos => 'Grillscherm · Foto\'s (twee producten)',
            self::GrillRightCategories => 'Grillscherm · Rechterkolom categorieën',
            self::GrillRightIntro => 'Grillscherm · Rechterkolom intro',
            self::GrillBoxTitle => 'Grillscherm · Kader titel',
            self::GrillBoxNote => 'Grillscherm · Kader notitie',
            self::GrillBoxProducts => 'Grillscherm · Kader producten',
            self::SnacksTitle => 'Snackscherm · Titel (leeg = categorienamen)',
            self::SnacksEyebrow => 'Snackscherm · Bovenregel',
            self::SnacksLeftCategories => 'Snackscherm · Linkerkolom categorieën',
            self::SnacksLeftIntro => 'Snackscherm · Linkerkolom intro',
            self::SnacksBoxTitle => 'Snackscherm · Kader titel',
            self::SnacksBoxProducts => 'Snackscherm · Kader producten',
            self::SnacksMiddleCategories => 'Snackscherm · Middenkolom categorieën',
            self::SnacksMiddleIntro => 'Snackscherm · Middenkolom intro',
            self::SnacksPhotos => 'Snackscherm · Foto\'s (twee producten)',
            self::SnacksRightCategories => 'Snackscherm · Rechterkolom categorieën',
            self::SnacksRightIntro => 'Snackscherm · Rechterkolom intro',
            self::ExtraEyebrow => 'Extra schermen · Bovenregel',
            self::DrinksCategories => 'Dranken als compacte prijslijst (vrije kolom op het laatste scherm 3 tot 5, anders een extra scherm)',
        };
    }

    public function defaultValue(): string
    {
        return match ($this) {
            self::SpecialEyebrow, self::ClassicEyebrow => 'Uit de oven · 100% halal',
            self::TrioOneEyebrow, self::TrioTwoEyebrow, self::TrioThreeEyebrow => '100% halal',
            self::SpecialPanelIntro => 'Gevouwen en knapperig gebakken, afgetopt met zwart en wit sesamzaad.',
            self::GrillEyebrow => 'Van de grill · 100% halal',
            self::GrillLeftIntro => 'Met rijst of patat, salade en saus',
            self::GrillPanelTitle => 'Spareribs',
            self::GrillRightIntro => 'Met patat, salade en gesmolten Goudse kaas',
            self::GrillBoxTitle => 'Dönerbox',
            self::GrillBoxNote => 'Met patat en salade',
            self::SnacksEyebrow, self::ExtraEyebrow => '100% halal',
            self::SnacksLeftIntro => 'Als wrap of broodje, met salade en saus naar keuze',
            self::SnacksBoxTitle => 'Patat',
            self::SnacksMiddleIntro => 'Dunne Turkse pizza (lahmacun)',
            self::SnacksRightIntro => 'Mino burger: huisgemaakte runderburger van 120 gram',
            default => '',
        };
    }
}
