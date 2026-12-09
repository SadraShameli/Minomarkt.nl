<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Blocks\MenuBook;

enum ClassicField: string implements LayoutField
{
    case BackgroundImage = 'classic_background_image';
    case ShowImages = 'classic_show_images';
    case ShowAllergens = 'classic_show_allergens';
    case UppercaseNames = 'classic_uppercase_names';

    public function kind(): LayoutFieldKind
    {
        return match ($this) {
            self::BackgroundImage => LayoutFieldKind::Image,
            self::ShowImages, self::ShowAllergens, self::UppercaseNames => LayoutFieldKind::Toggle,
        };
    }

    public function label(): string
    {
        return match ($this) {
            self::BackgroundImage => 'Achtergrondafbeelding',
            self::ShowImages => 'Categoriefoto\'s tonen',
            self::ShowAllergens => 'Allergenen tonen',
            self::UppercaseNames => 'Productnamen in hoofdletters',
        };
    }

    public function defaultValue(): string|bool
    {
        return match ($this) {
            self::ShowImages, self::UppercaseNames => true,
            self::ShowAllergens => false,
            default => '',
        };
    }
}
