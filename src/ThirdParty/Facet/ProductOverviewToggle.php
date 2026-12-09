<?php

declare(strict_types=1);

namespace App\ThirdParty\Facet;

enum ProductOverviewToggle: string
{
    case CategoryBadges = 'show_category_badges';
    case IngredientBadges = 'show_ingredient_badges';
    case AllergenBadges = 'show_allergen_badges';
    case LabelBadges = 'show_label_badges';
    case Ratings = 'show_ratings';

    public function label(): string
    {
        return match ($this) {
            self::CategoryBadges => 'Show Category Badges',
            self::IngredientBadges => 'Show Ingredient Badges',
            self::AllergenBadges => 'Show Allergen Badges',
            self::LabelBadges => 'Show Vegetarian & Spicy Badges',
            self::Ratings => 'Show Reviews',
        };
    }
}
