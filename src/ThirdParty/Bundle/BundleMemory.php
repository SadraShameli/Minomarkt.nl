<?php

declare(strict_types=1);

namespace App\ThirdParty\Bundle;

final class BundleMemory
{
    /** @var array<int, Bundle|null> */
    private static array $found = [];

    /** @var list<Bundle>|null */
    private static ?array $published = null;

    /**
     * @param \Closure(): ?Bundle $read
     */
    public static function find(int $id, \Closure $read): ?Bundle
    {
        if (!array_key_exists($id, self::$found)) {
            self::$found[$id] = $read();
        }

        return self::$found[$id];
    }

    /**
     * @param \Closure(): list<Bundle> $read
     * @return list<Bundle>
     */
    public static function published(\Closure $read): array
    {
        return self::$published ??= $read();
    }

    public static function forget(): void
    {
        self::$found = [];
        self::$published = null;
    }
}
