<?php

declare(strict_types=1);

namespace App\Product;

enum CategoryField: string
{
    case Kind = 'dish_kind';
    case HiddenPlaces = 'hidden_places';
    case HomeName = 'home_name';
    case HomePosition = 'home_position';

    public function of(\WP_Term $term): mixed
    {
        return get_term_meta($term->term_id, $this->value, true);
    }

    public function text(\WP_Term $term): string
    {
        $value = $this->of($term);

        return is_scalar($value) ? trim((string) $value) : '';
    }
}
