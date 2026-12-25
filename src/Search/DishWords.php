<?php

declare(strict_types=1);

namespace App\Search;

final class DishWords
{
    /** @var array<string, list<string>> */
    private const array MEATS = [
        'kip' => ['kip', 'kippen'],
        'kalkoen' => ['kalkoen'],
        'kalf' => ['kalfs'],
        'lam' => ['lams'],
        'rund' => ['runder', 'rund'],
        'tonijn' => ['tonijn'],
    ];

    /** @var list<string> */
    private const array PARTS = [
        'shoarma', 'doner', 'gyros', 'filet', 'burgers', 'burger', 'spareribs', 'nuggets', 'bout', 'koteletten', 'sate', 'sis', 'salade',
        'gehakt', 'bacon', 'ham', 'biefstuk', 'saus', 'drank', 'water', 'vleugels',
    ];

    /** @var list<string> */
    private const array DISHES = ['schotel', 'burger', 'wrap', 'broodje', 'pizza', 'kapsalon', 'salade'];

    /**
     * @return list<string>
     */
    public static function ofName(string $name): array
    {
        return self::extra(self::words($name), true);
    }

    /**
     * @return list<string>
     */
    public static function ofText(string $text): array
    {
        return self::extra(self::words($text), false);
    }

    public static function shareMeat(string $category, string $dish): bool
    {
        $words = self::words($category);
        $meats = array_filter(
            array_keys(self::MEATS),
            static fn (string $meat): bool => array_any($words, static fn (string $word): bool => str_starts_with($word, $meat)),
        );

        return array_intersect($meats, [...self::words($dish), ...self::ofName($dish)]) !== [];
    }

    /**
     * @param list<string> $words
     * @return list<string>
     */
    private static function extra(array $words, bool $isName): array
    {
        $found = $words;
        $meats = [];

        foreach ($words as $word) {
            $part = array_find(self::PARTS, static fn (string $part): bool => str_ends_with($word, $part));
            $meat = self::meat($part !== null ? substr($word, 0, -strlen($part)) : $word);
            if ($meat !== null) {
                $meats[] = $meat;
            }
            if ($part !== null && $word !== $part && ($meat !== null || strlen($part) > 3)) {
                $found[] = $part;
            }
        }

        $found = [...$found, ...$meats];
        foreach ($isName ? array_unique($meats) : [] as $meat) {
            foreach (array_intersect(self::DISHES, $found) as $dish) {
                $found[] = self::MEATS[$meat][0] . $dish;
            }
        }

        $haystack = ' ' . implode(' ', $found) . ' ';
        foreach (SearchSynonyms::all() as $synonym) {
            if (array_any($synonym->found, static fn (string $word): bool => str_contains($haystack, ' ' . $word . ' '))) {
                $found[] = $synonym->term;
            }
        }

        return array_values(array_diff(array_unique($found), $words));
    }

    private static function meat(string $word): ?string
    {
        return array_find_key(self::MEATS, static fn (array $forms, string $meat): bool => $word === $meat || in_array($word, $forms, true));
    }

    /**
     * @return list<string>
     */
    private static function words(string $text): array
    {
        return array_values(array_unique(preg_split('/[^a-z0-9]+/', strtolower(remove_accents($text)), -1, PREG_SPLIT_NO_EMPTY) ?: []));
    }
}
