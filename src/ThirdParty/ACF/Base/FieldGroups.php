<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Base;

use App\Core\Cache\Cache;
use App\Core\Cache\CacheGroup;
use App\Core\Cache\CacheStore;
use App\Core\ThemeRevision;

final class FieldGroups
{
    /** @var array<string, array<string, mixed>>|null */
    private static ?array $stored = null;

    /** @var array<string, array<string, mixed>> */
    private static array $built = [];

    /** @param \Closure(): array<string, mixed> $build */
    public static function add(string $name, \Closure $build): void
    {
        $group = self::stored()[$name] ?? null;
        if (!is_array($group)) {
            $group = $build();
            self::$built[$name] = $group;
        }

        acf_add_local_field_group($group);
    }

    public static function save(): void
    {
        if (self::$built === [] || ThemeRevision::current() === null) {
            return;
        }

        self::store()->set(self::key(), self::$built + self::stored());
        self::$built = [];
    }

    /** @return array<string, array<string, mixed>> */
    private static function stored(): array
    {
        if (self::$stored === null) {
            $groups = ThemeRevision::current() !== null ? self::store()->get(self::key()) : null;
            self::$stored = is_array($groups) ? $groups : [];
        }

        return self::$stored;
    }

    private static function store(): CacheStore
    {
        return Cache::for(CacheGroup::BlockFields, DAY_IN_SECONDS, false);
    }

    private static function key(): string
    {
        return hash('sha256', ThemeRevision::current() . get_locale() . acf_get_setting('version'));
    }
}
