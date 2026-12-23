<?php

declare(strict_types=1);

namespace App\Listing;

final readonly class ListChoices
{
    /**
     * @param list<ListChoice> $items
     */
    public function __construct(
        public string $label,
        public string $parameter,
        public array $items,
    ) {
    }

    /**
     * @param array<array-key, string> $labels
     * @param list<string> $available
     */
    public static function withAll(string $label, string $parameter, ListAddress $address, array $labels, string $active, array $available): self
    {
        $items = [new ListChoice('', __('Alles', 'minomarkt'), $address->with($parameter, '')->forPage(1), $active === '')];
        foreach ($labels as $key => $name) {
            $value = (string) $key;
            $items[] = new ListChoice(
                $value,
                $name,
                $address->with($parameter, $value)->forPage(1),
                $value === $active,
                $value === $active || in_array($value, $available, true),
            );
        }

        return new self($label, $parameter, $items);
    }

    public function active(): string
    {
        return array_find($this->items, static fn (ListChoice $choice): bool => $choice->isActive)->value ?? '';
    }
}
