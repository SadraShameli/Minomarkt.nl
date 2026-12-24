<?php

declare(strict_types=1);

namespace App\Deployment\ContentUpgrade;

use App\Product\CategoryField;
use App\Product\CategoryKind;
use App\Product\CategoryPlace;

enum CategoryToday: string
{
    case SpecialPizzas = 'speciale-pizza-s';
    case ClassicPizzas = 'klassieke-pizza-s';
    case VegetarianPizzas = 'vegetarische-pizza-s';
    case ChickenPizzas = 'kip-pizza-s';
    case MeatPizzas = 'vlees-pizza-s';
    case BarbecuePizzas = 'barbecue-pizza-s';
    case TunaPizzas = 'tonijn-pizza-s';
    case Kapsalon = 'kapsalon';
    case Platters = 'schotels';
    case Wraps = 'wraps-en-broodjes';
    case Burgers = 'burgers-en-snacks';
    case TurkishPizzas = 'turkse-pizza-s';
    case Kumpir = 'kumpir';
    case Calzones = 'calzone';
    case Salads = 'salades';
    case Drinks = 'drinken';
    case Desserts = 'nagerechten';

    /**
     * @return array<string, int|string|list<string>>
     */
    public function values(): array
    {
        return array_filter([
            CategoryField::Kind->value => $this->kind()->value,
            CategoryField::HiddenPlaces->value => $this->position() === null ? [CategoryPlace::Home->value] : [],
            CategoryField::HomeName->value => $this->homeName(),
            CategoryField::HomePosition->value => $this->position() ?? 0,
        ], static fn (int|string|array $value): bool => $value !== [] && $value !== '' && $value !== 0);
    }

    private function kind(): CategoryKind
    {
        return match ($this) {
            self::SpecialPizzas, self::ClassicPizzas, self::VegetarianPizzas, self::ChickenPizzas,
            self::MeatPizzas, self::BarbecuePizzas, self::TunaPizzas => CategoryKind::Pizza,
            self::Kapsalon => CategoryKind::Kapsalon,
            self::Platters => CategoryKind::Platters,
            self::Wraps => CategoryKind::Wraps,
            self::Burgers => CategoryKind::Burgers,
            self::TurkishPizzas => CategoryKind::TurkishPizza,
            self::Kumpir => CategoryKind::Kumpir,
            self::Calzones => CategoryKind::Calzone,
            self::Salads => CategoryKind::Salads,
            self::Drinks => CategoryKind::Drinks,
            self::Desserts => CategoryKind::Desserts,
        };
    }

    private function homeName(): string
    {
        return match ($this) {
            self::Wraps => 'Döner en wraps',
            self::Burgers => 'Burgers',
            self::TurkishPizzas => 'Turkse pizza',
            self::Calzones => 'Calzone',
            default => '',
        };
    }

    private function position(): ?int
    {
        return match ($this) {
            self::SpecialPizzas, self::ClassicPizzas, self::VegetarianPizzas, self::ChickenPizzas,
            self::MeatPizzas, self::BarbecuePizzas, self::TunaPizzas => 1,
            self::Kapsalon => 2,
            self::Platters => 3,
            self::Wraps => 4,
            self::Burgers => 5,
            self::TurkishPizzas => 6,
            self::Kumpir => 7,
            self::Calzones => 8,
            self::Salads => 9,
            self::Drinks, self::Desserts => null,
        };
    }
}
