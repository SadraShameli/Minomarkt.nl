<?php

declare(strict_types=1);

namespace App\Forms;

final class FormMoment
{
    public const string FIELD = 'mino_moment';

    public const int FASTEST_SECONDS = 3;

    private const string SEPARATOR = '-';

    private const int LONGEST_SECONDS = DAY_IN_SECONDS;

    public static function stamp(): string
    {
        $now = (string) time();

        return $now . self::SEPARATOR . self::signature($now);
    }

    public static function isPlausible(string $stamp): bool
    {
        [$moment, $signature] = array_pad(explode(self::SEPARATOR, $stamp, 2), 2, '');
        $age = time() - (int) $moment;

        return hash_equals(self::signature($moment), $signature) && $age >= self::FASTEST_SECONDS && $age <= self::LONGEST_SECONDS;
    }

    private static function signature(string $moment): string
    {
        return wp_hash(self::FIELD . '|' . $moment);
    }
}
