<?php

declare(strict_types=1);

namespace App\Product;

use App\Shop\ShopFacts;

enum ProductTaxonomy: string
{
    case Category = 'product_cat';
    case Tag = 'product_tag';
    case Ingredient = 'ingredient';
    case Allergen = 'allergen';
    case Diet = 'diet';

    /** @var list<string> */
    private const array PROPER_NAMES = ['Adana', 'Griekse', 'Turkse'];

    public function indexable(): bool
    {
        return match ($this) {
            self::Category, self::Tag => true,
            self::Ingredient, self::Allergen, self::Diet => false,
        };
    }

    public function heading(string $name): string
    {
        return match ($this) {
            self::Category => sprintf(__('%s bestellen', 'minomarkt'), $name),
            self::Ingredient => sprintf(__('Gerechten met %s', 'minomarkt'), self::inSentence($name)),
            self::Allergen => sprintf(__('Gerechten met geregistreerd allergeen: %s', 'minomarkt'), self::inSentence($name)),
            self::Tag, self::Diet => $name,
        };
    }

    public function description(string $name): string
    {
        return match ($this) {
            self::Category => sprintf(__('Bekijk ons assortiment %1$s. Bestel online en haal je bestelling op bij %2$s in Alkmaar.', 'minomarkt'), self::inSentence($name), ShopFacts::name()),
            self::Ingredient => sprintf(__('Bekijk gerechten waarbij %s als ingrediënt is vermeld. Controleer per product de ingrediënten en beschikbare opties.', 'minomarkt'), self::inSentence($name)),
            self::Allergen => sprintf(__('Bij deze gerechten is %s als allergeen geregistreerd. Neem bij een allergie vóór het bestellen contact met ons op.', 'minomarkt'), self::inSentence($name)),
            self::Diet => sprintf(__('Bekijk gerechten die zijn ingedeeld bij %s. Bespreek specifieke dieetwensen vóór het bestellen met ons.', 'minomarkt'), self::inSentence($name)),
            self::Tag => sprintf(__('Bekijk gerechten met het kenmerk %s.', 'minomarkt'), self::inSentence($name)),
        };
    }

    private static function inSentence(string $name): string
    {
        return in_array(strtok($name, ' '), self::PROPER_NAMES, true) ? $name : mb_strtolower($name);
    }
}
