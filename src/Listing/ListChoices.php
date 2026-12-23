<?php

declare(strict_types=1);

namespace App\Listing;

final readonly class ListChoices
{
    private const string SEPARATOR = ',';

    /**
     * @param list<ListChoice> $items
     */
    public function __construct(
        public string $label,
        public string $parameter,
        public array $items,
        public bool $isSeveral = false,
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

    /**
     * @param array<array-key, string> $labels
     * @param list<string> $active
     * @param list<string> $available
     */
    public static function severalWithAll(string $label, string $parameter, ListAddress $address, array $labels, array $active, array $available): self
    {
        $items = [new ListChoice('', __('Alles', 'minomarkt'), $address->with($parameter, '')->forPage(1), $active === [])];
        foreach ($labels as $key => $name) {
            $value = (string) $key;
            $isActive = in_array($value, $active, true);
            $next = $isActive ? array_values(array_diff($active, [$value])) : [...$active, $value];
            $items[] = new ListChoice(
                $value,
                $name,
                $address->with($parameter, self::join($next))->forPage(1),
                $isActive,
                $isActive || in_array($value, $available, true),
            );
        }

        return new self($label, $parameter, $items, isSeveral: true);
    }

    /**
     * @param list<string> $values
     */
    public static function join(array $values): string
    {
        return implode(self::SEPARATOR, $values);
    }

    /**
     * @return list<string>
     */
    public static function split(string $values): array
    {
        return array_values(array_unique(array_filter(explode(self::SEPARATOR, $values), static fn (string $value): bool => $value !== '')));
    }

    public function active(): string
    {
        return self::join(array_values(array_filter(array_map(
            static fn (ListChoice $choice): string => $choice->isActive ? $choice->value : '',
            $this->items,
        ), static fn (string $value): bool => $value !== '')));
    }
}
