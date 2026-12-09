<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Blocks\MenuBook;

enum TableMenuField: string implements LayoutField
{
    case GrillTitle = 'table_grill_title';
    case GrillAccent = 'table_grill_accent';
    case GrillPhoto = 'table_grill_photo';
    case GrillCategories = 'table_grill_categories';
    case GrillAside = 'table_grill_aside';
    case GrillBoxProducts = 'table_grill_box_products';
    case KapsalonEyebrow = 'table_kapsalon_eyebrow';
    case KapsalonTitle = 'table_kapsalon_title';
    case KapsalonPhoto = 'table_kapsalon_photo';
    case KapsalonCategories = 'table_kapsalon_categories';
    case KapsalonBoxTitle = 'table_kapsalon_box_title';
    case KapsalonBoxProducts = 'table_kapsalon_box_products';
    case SecondCategories = 'table_second_categories';
    case DrinksCategories = 'table_drinks_categories';

    public function kind(): LayoutFieldKind
    {
        return match ($this) {
            self::GrillCategories, self::KapsalonCategories, self::SecondCategories,
            self::DrinksCategories => LayoutFieldKind::Categories,
            self::GrillPhoto, self::GrillBoxProducts, self::KapsalonPhoto,
            self::KapsalonBoxProducts => LayoutFieldKind::Products,
            default => LayoutFieldKind::Text,
        };
    }

    public function label(): string
    {
        return match ($this) {
            self::GrillTitle => 'Grillkaart · Titel',
            self::GrillAccent => 'Grillkaart · Titel accent',
            self::GrillPhoto => 'Grillkaart · Foto (product)',
            self::GrillCategories => 'Grillkaart · Categorieën',
            self::GrillAside => 'Grillkaart · Tekst naast sectietitel',
            self::GrillBoxProducts => 'Grillkaart · Kader producten',
            self::KapsalonEyebrow => 'Kapsalonkaart · Bovenregel',
            self::KapsalonTitle => 'Kapsalonkaart · Titel (leeg = eerste categorie)',
            self::KapsalonPhoto => 'Kapsalonkaart · Foto (product)',
            self::KapsalonCategories => 'Kapsalonkaart · Hoofdlijst categorieën',
            self::KapsalonBoxTitle => 'Kapsalonkaart · Kader titel',
            self::KapsalonBoxProducts => 'Kapsalonkaart · Kader producten',
            self::SecondCategories => 'Kapsalonkaart · Tweede lijst categorieën',
            self::DrinksCategories => 'Kapsalonkaart · Dranken categorieën',
        };
    }

    public function defaultValue(): string
    {
        return match ($this) {
            self::GrillTitle => 'Van de',
            self::GrillAccent => 'grill.',
            self::GrillAside => '100% halal vlees',
            self::KapsalonEyebrow => 'Klein of groot · met Gouda',
            self::KapsalonBoxTitle => 'Döner box',
            default => '',
        };
    }
}
