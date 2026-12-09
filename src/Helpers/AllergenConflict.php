<?php

declare(strict_types=1);

namespace App\Helpers;

use App\Customer\Customer;

final class AllergenConflict
{
    /** @var array<int,int>|null */
    private static ?array $cache = null;

    /** @return array<int,int> */
    public static function userAllergenIds(): array
    {
        return self::$cache ??= Customer::current()?->preferences()->allergens ?? [];
    }

    /**
     * @param array<int,int|string> $productAllergenIds
     * @return array<int,int>
     */
    public static function conflictingIds(array $productAllergenIds): array
    {
        $userIds = self::userAllergenIds();
        if ($userIds === []) {
            return [];
        }

        return array_values(array_intersect(array_map('intval', $productAllergenIds), $userIds));
    }

    /**
     * @param array<int,int> $conflictingIds
     * @return array<int,string>
     */
    public static function namesFor(array $conflictingIds): array
    {
        $names = [];
        foreach ($conflictingIds as $id) {
            $term = get_term($id, 'allergen');
            if ($term instanceof \WP_Term) {
                $names[] = $term->name;
            }
        }

        return $names;
    }

    /**
     * @return array<int, string>
     */
    public static function userAllergenNames(): array
    {
        $map = [];
        foreach (self::userAllergenIds() as $id) {
            $term = get_term($id, 'allergen');
            if ($term instanceof \WP_Term) {
                $map[$id] = $term->name;
            }
        }

        return $map;
    }
}
