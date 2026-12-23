<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Blocks\MenuBook;

enum MenuCategoryPhoto: string
{
    case SpecialPizzas = 'speciale-pizza-s';
    case ClassicPizzas = 'klassieke-pizza-s';
    case VegetarianPizzas = 'vegetarische-pizza-s';
    case ChickenPizzas = 'kip-pizza-s';
    case MeatPizzas = 'vlees-pizza-s';
    case BarbecuePizzas = 'barbecue-pizza-s';
    case TunaPizzas = 'tonijn-pizza-s';
    case Wraps = 'wraps-en-broodjes';
    case Kapsalon = 'kapsalon';
    case Platters = 'schotels';
    case Burgers = 'burgers-en-snacks';
    case Salads = 'salades';

    /**
     * @param list<MenuDish> $dishes
     */
    public static function idFor(string $category, array $dishes): int
    {
        $chosen = self::tryFrom($category)?->dish();
        $pictured = array_filter($dishes, static fn (MenuDish $dish): bool => $dish->imageId > 0);
        $dish = array_find($pictured, static fn (MenuDish $dish): bool => $dish->slug === $chosen) ?? array_first($pictured);

        return $dish->imageId ?? 0;
    }

    private function dish(): string
    {
        return match ($this) {
            self::SpecialPizzas => 'mino-creamy-beef-special',
            self::ClassicPizzas => 'pizza-dubbele-salami',
            self::VegetarianPizzas => 'pizza-vegetarian',
            self::ChickenPizzas => 'pizza-tropicana',
            self::MeatPizzas => 'pizza-meat-lover',
            self::BarbecuePizzas => 'pizza-barbecue-lover',
            self::TunaPizzas => 'pizza-sunshine',
            self::Wraps => 'kalfsdoner',
            self::Kapsalon => 'kapsalon-kalfsdoner-klein',
            self::Platters => 'mino-mix-schotel',
            self::Burgers => 'dubbele-mino-burger-speciaal',
            self::Salads => 'griekse-salade',
        };
    }
}
