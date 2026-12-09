<?php

declare(strict_types=1);

namespace App\ThirdParty\Checkout;

enum CheckoutFieldLayout: string
{
    case First = 'form-row-first';

    case Last = 'form-row-last';

    case Wide = 'form-row-wide';

    /**
     * @param array<string, mixed> $field
     * @return array<string, mixed>
     */
    public function apply(array $field): array
    {
        $existing = $field['class'] ?? [];
        $classes = is_array($existing) ? array_filter($existing, 'is_string') : [];
        $layouts = array_map(static fn (self $layout): string => $layout->value, self::cases());
        $field['class'] = [...array_values(array_diff($classes, $layouts)), $this->value];

        return $field;
    }
}
