<?php

declare(strict_types=1);

namespace App\Catalogue;

use App\Listing\ListChoices;
use App\Listing\RequestedParameter;

enum CatalogueParameter: string
{
    use RequestedParameter;

    case Search = '_product_search';
    case Category = '_product_category';
    case Ingredient = '_product_ingredients';
    case Allergen = '_product_allergens';
    case Label = '_product_labels';
    case Page = '_paged';

    /**
     * @return list<string>
     */
    public function chosen(): array
    {
        $values = $_GET[$this->value] ?? null;
        if (!is_array($values)) {
            return $this->requestedValues();
        }

        return ListChoices::split(ListChoices::join(array_map(
            static fn (string $value): string => sanitize_text_field(wp_unslash($value)),
            array_values(array_filter($values, is_string(...))),
        )));
    }

    public function sent(): ?string
    {
        $value = $_GET[$this->value] ?? '';

        return is_string($value) ? wp_unslash($value) : null;
    }
}
