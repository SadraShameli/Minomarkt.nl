<?php

declare(strict_types=1);

namespace App\Profiling;

final class RunName
{
    private const string PATTERN = '/^\d{8}-\d{6}-[a-z]+$/D';

    public static function create(int $now, string $environment): string
    {
        return sprintf('%s-%s', gmdate('Ymd-His', $now), $environment);
    }

    public static function isValid(string $name): bool
    {
        return preg_match(self::PATTERN, $name) === 1;
    }
}
