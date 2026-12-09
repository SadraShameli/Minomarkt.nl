<?php

declare(strict_types=1);

namespace App\Admin\Action;

final class DateArgument
{
    /** @var array<string, int> */
    private const RELATIVE_DAYS = [
        'vandaag' => 0,
        'today' => 0,
        'morgen' => 1,
        'tomorrow' => 1,
        'overmorgen' => 2,
    ];

    /** @var list<string> */
    private const ABSOLUTE_FORMATS = ['!Y-m-d', '!d-m-Y', '!d/m/Y', '!j-n-Y'];

    /** @var list<string> */
    private const YEARLESS_FORMATS = ['!d-m', '!j-n', '!d/m'];

    private const TIME_PATTERN = '/^([01]?\d|2[0-3])[:.]?([0-5]\d)$/';

    public static function date(string $value, ?\DateTimeImmutable $today = null): ?\DateTimeImmutable
    {
        $timezone = wp_timezone();
        $today = ($today ?? new \DateTimeImmutable('now', $timezone))->setTime(0, 0);
        $value = strtolower(trim($value));

        if (isset(self::RELATIVE_DAYS[$value])) {
            return $today->modify(sprintf('+%d days', self::RELATIVE_DAYS[$value]));
        }

        foreach (self::ABSOLUTE_FORMATS as $format) {
            $parsed = self::strict($format, $value, $timezone);
            if ($parsed !== null) {
                return $parsed;
            }
        }

        foreach (self::YEARLESS_FORMATS as $format) {
            $parsed = self::strict($format, $value, $timezone);
            if ($parsed !== null) {
                $dated = $parsed->setDate((int) $today->format('Y'), (int) $parsed->format('n'), (int) $parsed->format('j'));

                return $dated < $today ? $dated->modify('+1 year') : $dated;
            }
        }

        return null;
    }

    public static function minutes(string $value): ?int
    {
        if (preg_match(self::TIME_PATTERN, trim($value), $matches) !== 1) {
            return null;
        }

        return ((int) $matches[1]) * 60 + (int) $matches[2];
    }

    public static function at(\DateTimeImmutable $day, int $minutes): \DateTimeImmutable
    {
        return $day->setTime(intdiv($minutes, 60), $minutes % 60);
    }

    private static function strict(string $format, string $value, \DateTimeZone $timezone): ?\DateTimeImmutable
    {
        $parsed = \DateTimeImmutable::createFromFormat($format, $value, $timezone);
        $errors = \DateTimeImmutable::getLastErrors();

        if (!$parsed instanceof \DateTimeImmutable || ($errors !== false && ($errors['warning_count'] > 0 || $errors['error_count'] > 0))) {
            return null;
        }

        return $parsed;
    }
}
