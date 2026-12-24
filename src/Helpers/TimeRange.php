<?php

declare(strict_types=1);

namespace App\Helpers;

final class TimeRange
{
    private const string TIME_FORMAT = 'H:i';

    private const string SEPARATOR = '–';

    public static function between(\DateTimeInterface $start, \DateTimeInterface $end): string
    {
        return self::join(self::time($start), self::time($end));
    }

    public static function join(string $from, string $until): string
    {
        return $from . self::SEPARATOR . $until;
    }

    private static function time(\DateTimeInterface $moment): string
    {
        return (string) wp_date(self::TIME_FORMAT, $moment->getTimestamp());
    }
}
