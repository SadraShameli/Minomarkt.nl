<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Blocks\MenuBook;

enum MenuVariantKind: string
{
    case Classic = 'classic';
    case Creme = 'creme';
    case Trifold = 'trifold';
    case Table = 'table';
    case GrillMenu = 'grillmenu';
    case MenuCard = 'menucard';

    public function label(): string
    {
        return match ($this) {
            self::Classic => 'TV · Klassiek',
            self::Creme => 'TV · Crème',
            self::Trifold => 'Drukwerk · Tri-fold A4',
            self::Table => 'Drukwerk · Tafelmenu A5',
            self::GrillMenu => 'Drukwerk · Grill-menu A4',
            self::MenuCard => 'Drukwerk · Menukaart A4',
        };
    }

    /**
     * @return list<LayoutField>
     */
    public function fields(): array
    {
        return match ($this) {
            self::Classic => ClassicField::cases(),
            self::Creme => CremeField::cases(),
            self::Trifold => TrifoldField::cases(),
            self::Table => TableMenuField::cases(),
            self::GrillMenu => GrillMenuField::cases(),
            self::MenuCard => MenuCardField::cases(),
        };
    }

    /**
     * @return array<string, string>
     */
    public static function choices(): array
    {
        $choices = [];
        foreach (self::cases() as $kind) {
            $choices[$kind->value] = $kind->label();
        }

        return $choices;
    }
}
