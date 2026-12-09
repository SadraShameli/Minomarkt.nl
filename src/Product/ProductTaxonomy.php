<?php

declare(strict_types=1);

namespace App\Product;

enum ProductTaxonomy: string
{
    case Category = 'product_cat';
    case Tag = 'product_tag';
    case Ingredient = 'ingredient';
    case Allergen = 'allergen';
    case Diet = 'diet';

    public function indexable(): bool
    {
        return match ($this) {
            self::Category, self::Tag => true,
            self::Ingredient, self::Allergen, self::Diet => false,
        };
    }

    public function facetName(): ?string
    {
        return match ($this) {
            self::Category => 'product_category',
            self::Ingredient => 'product_ingredients',
            self::Allergen => 'product_allergens',
            self::Tag, self::Diet => null,
        };
    }

    public function heading(string $name): string
    {
        return match ($this) {
            self::Category => sprintf(__('Bestel %s', 'minomarkt'), mb_strtolower($name)),
            self::Ingredient => sprintf(__('Gerechten met %s', 'minomarkt'), mb_strtolower($name)),
            self::Allergen => sprintf(__('Gerechten met geregistreerd allergeen: %s', 'minomarkt'), mb_strtolower($name)),
            self::Tag, self::Diet => $name,
        };
    }

    public function description(string $name): string
    {
        return match ($this) {
            self::Category => sprintf(__('Bekijk ons assortiment %s. Bestel online en haal je bestelling op bij Mino Markt in Alkmaar.', 'minomarkt'), mb_strtolower($name)),
            self::Ingredient => sprintf(__('Bekijk gerechten waarbij %s als ingrediënt is vermeld. Controleer per product de ingrediënten en beschikbare opties.', 'minomarkt'), mb_strtolower($name)),
            self::Allergen => sprintf(__('Bij deze gerechten is %s als allergeen geregistreerd. Neem bij een allergie vóór het bestellen contact met ons op.', 'minomarkt'), mb_strtolower($name)),
            self::Diet => sprintf(__('Bekijk gerechten die zijn ingedeeld bij %s. Bespreek specifieke dieetwensen vóór het bestellen met ons.', 'minomarkt'), mb_strtolower($name)),
            self::Tag => sprintf(__('Bekijk gerechten met het kenmerk %s.', 'minomarkt'), mb_strtolower($name)),
        };
    }
}
