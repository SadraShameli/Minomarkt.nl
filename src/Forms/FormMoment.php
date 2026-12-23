<?php

declare(strict_types=1);

namespace App\Forms;

final class FormMoment
{
    public const string FIELD = 'mino_moment';

    private const string SEPARATOR = '-';

    private const int FASTEST_SECONDS = 4;

    private const int LONGEST_SECONDS = 30 * DAY_IN_SECONDS;

    public static function stamp(FormKind $kind): string
    {
        $now = (string) time();

        return $now . self::SEPARATOR . self::signature($kind, $now);
    }

    public static function isPlausible(FormKind $kind, string $stamp): bool
    {
        [$moment, $signature] = array_pad(explode(self::SEPARATOR, $stamp, 2), 2, '');
        $age = time() - (int) $moment;

        return hash_equals(self::signature($kind, $moment), $signature) && $age >= self::FASTEST_SECONDS && $age <= self::LONGEST_SECONDS;
    }

    private static function signature(FormKind $kind, string $moment): string
    {
        return wp_hash(self::FIELD . '|' . $kind->value . '|' . $moment);
    }
}
