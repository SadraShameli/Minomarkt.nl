<?php

declare(strict_types=1);

namespace App\Listing;

trait RequestedParameter
{
    public function requested(): string
    {
        $value = $_GET[$this->value] ?? null;

        return is_string($value) ? mb_substr(trim(sanitize_text_field(wp_unslash($value))), 0, 100) : '';
    }

    public function requestedPage(): int
    {
        return max(1, (int) $this->requested());
    }
}
