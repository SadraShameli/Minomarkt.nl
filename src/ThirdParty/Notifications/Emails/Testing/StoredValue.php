<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Emails\Testing;

final class StoredValue
{
    /**
     * @param \Closure(): mixed $during
     */
    public static function keepOption(string $option, \Closure $during): void
    {
        self::filtered('pre_update_option_' . $option, static fn (mixed $value, mixed $stored): mixed => $stored, 2, $during);
    }

    /**
     * @param \Closure(): mixed $during
     */
    public static function keepSiteOption(string $option, \Closure $during): void
    {
        self::filtered('pre_update_site_option_' . $option, static fn (mixed $value, mixed $stored): mixed => $stored, 2, $during);
    }

    /**
     * @param \Closure(): mixed $during
     */
    public static function keepUserMeta(string $metaKey, \Closure $during): void
    {
        self::filtered(
            'update_user_metadata',
            static fn (?bool $check, int $userId, string $key): ?bool => $key === $metaKey ? true : $check,
            3,
            $during,
        );
    }

    /**
     * @param \Closure(): mixed $during
     */
    private static function filtered(string $hook, \Closure $filter, int $arguments, \Closure $during): void
    {
        add_filter($hook, $filter, PHP_INT_MAX, $arguments);

        try {
            $during();
        } finally {
            remove_filter($hook, $filter, PHP_INT_MAX);
        }
    }
}
