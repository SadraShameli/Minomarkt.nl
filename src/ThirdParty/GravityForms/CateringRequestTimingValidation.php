<?php

declare(strict_types=1);

namespace App\ThirdParty\GravityForms;

use App\Core\Bootable;

final class CateringRequestTimingValidation implements Bootable
{
    private const FORM_ID = 1;

    private const DATE_FIELD_ID = 4;

    private const TIME_FIELD_ID = 5;

    private const DATE_FORMAT = 'dmy';

    private const OPEN_MINUTES = 12 * 60;

    private const CLOSE_MINUTES = 21 * 60;

    private const STEP_MINUTES = 15;

    public function boot(): void
    {
        if (!class_exists(\GFAPI::class)) {
            return;
        }

        add_filter('gform_field_validation_' . self::FORM_ID . '_' . self::DATE_FIELD_ID, [$this, 'validateDate'], 10, 2);
        add_filter('gform_field_validation_' . self::FORM_ID . '_' . self::TIME_FIELD_ID, [$this, 'validateTime'], 10, 2);
    }

    /**
     * @return array<string, string>
     */
    public static function times(): array
    {
        $times = array_map(
            static fn (int $minutes): string => sprintf('%02d:%02d', intdiv($minutes, 60), $minutes % 60),
            range(self::OPEN_MINUTES, self::CLOSE_MINUTES, self::STEP_MINUTES),
        );

        return array_combine($times, $times);
    }

    /**
     * @param array<string, mixed> $result
     * @return array<string, mixed>
     */
    public function validateDate(array $result, mixed $value): array
    {
        if (empty($result['is_valid']) || !class_exists(\GFCommon::class) || !is_string($value) || trim($value) === '') {
            return $result;
        }

        $parsed = \GFCommon::parse_date($value, self::DATE_FORMAT);
        if (!isset($parsed['year'], $parsed['month'], $parsed['day']) || !checkdate((int) $parsed['month'], (int) $parsed['day'], (int) $parsed['year'])) {
            return $result;
        }

        $entered = sprintf('%04d-%02d-%02d', $parsed['year'], $parsed['month'], $parsed['day']);
        if ($entered >= current_time('Y-m-d')) {
            return $result;
        }

        $result['is_valid'] = false;
        $result['message'] = __('Kies een datum vanaf vandaag.', 'minomarkt');

        return $result;
    }

    /**
     * @param array<string, mixed> $result
     * @return array<string, mixed>
     */
    public function validateTime(array $result, mixed $value): array
    {
        if (empty($result['is_valid'])) {
            return $result;
        }

        $minutes = self::minutesFrom($value);
        $empty = $value === null
            || (is_string($value) && trim($value) === '')
            || (is_array($value) && array_all($value, static fn (mixed $part): bool => $part === null || $part === ''));
        if ($empty || ($minutes !== null && $minutes >= self::OPEN_MINUTES && $minutes <= self::CLOSE_MINUTES)) {
            return $result;
        }

        $result['is_valid'] = false;
        $result['message'] = __('Kies een ophaaltijd tussen 12:00 en 21:00.', 'minomarkt');

        return $result;
    }

    private static function minutesFrom(mixed $value): ?int
    {
        if (is_string($value) && preg_match('/^(\d{1,2}):(\d{1,2})$/D', trim($value), $matches) === 1) {
            $value = [$matches[1], $matches[2]];
        }

        if (!is_array($value)) {
            return null;
        }

        $hour = $value[0] ?? null;
        $minute = $value[1] ?? null;
        if (!is_numeric($hour) || !is_numeric($minute)) {
            return null;
        }

        $hour = (int) $hour;
        $minute = (int) $minute;

        return $hour >= 0 && $hour <= 23 && $minute >= 0 && $minute <= 59 ? ($hour * 60) + $minute : null;
    }
}
