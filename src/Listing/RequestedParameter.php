<?php

declare(strict_types=1);

namespace App\Listing;

trait RequestedParameter
{
    public function requested(int $longest = 100): string
    {
        $value = $_GET[$this->value] ?? null;

        return is_string($value) ? mb_substr(trim(sanitize_text_field(wp_unslash($value))), 0, $longest) : '';
    }

    /**
     * @return list<string>
     */
    public function requestedValues(): array
    {
        return ListChoices::split($this->requested(longest: 1000));
    }

    public function requestedPage(): int
    {
        return max(1, (int) $this->requested());
    }
}
