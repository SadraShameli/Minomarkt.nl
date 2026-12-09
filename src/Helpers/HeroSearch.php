<?php

declare(strict_types=1);

namespace App\Helpers;

final class HeroSearch
{
    public const string FIELD = 'show_search';

    public const string CONTEXT_KEY = 'showSearch';

    public const bool SHOWN_BY_DEFAULT = true;

    /**
     * @param array<string, mixed> $fields
     */
    public static function isShown(array $fields): bool
    {
        $value = $fields[self::FIELD] ?? null;

        return $value === null ? self::SHOWN_BY_DEFAULT : (bool) $value;
    }
}
