<?php

declare(strict_types=1);

namespace App\ThirdParty\Pickup;

final readonly class PickupDay
{
    private const string TIME_FIELD = 'mino-slot-time-';

    /**
     * @param array<int, array{start: string, end: string, timestamp: int, label: string, available: bool, remaining: int}> $slots
     */
    private function __construct(
        public string $date,
        public string $label,
        public string $weekday,
        public string $dayOfMonth,
        public string $fieldId,
        public array $slots,
        public string $chosenStart,
        public bool $isChosen,
        public string $error,
    ) {
    }

    public static function fieldIdFor(string $date): string
    {
        return self::TIME_FIELD . $date;
    }

    /**
     * @param array<int, array{date: string, dayLabel: string, slots: array<int, array{start: string, end: string, timestamp: int, label: string, available: bool, remaining: int}>}> $days
     * @return list<self>
     */
    public static function listOf(array $days, ?string $preferredTime, string $errorField, string $error): array
    {
        $chosenDate = self::chosenDate($days, $preferredTime, $errorField);

        return array_values(array_map(static function (array $day) use ($chosenDate, $preferredTime, $errorField, $error): self {
            $fieldId = self::fieldIdFor($day['date']);
            $noon = new \DateTimeImmutable($day['date'] . ' 12:00', wp_timezone());

            return new self(
                $day['date'],
                $day['dayLabel'],
                (string) wp_date('D', $noon->getTimestamp()),
                (string) wp_date('j M', $noon->getTimestamp()),
                $fieldId,
                $day['slots'],
                $fieldId === $errorField ? '' : self::firstStart($day['slots'], $preferredTime) ?? self::firstStart($day['slots']) ?? '',
                $day['date'] === $chosenDate,
                $fieldId === $errorField ? $error : '',
            );
        }, $days));
    }

    /**
     * @param array<int, array{date: string, slots: array<int, array{start: string, available: bool}>}> $days
     */
    private static function chosenDate(array $days, ?string $preferredTime, string $errorField): string
    {
        $chosen = array_find($days, static fn (array $day): bool => self::fieldIdFor($day['date']) === $errorField)
            ?? ($preferredTime !== null ? array_find($days, static fn (array $day): bool => self::firstStart($day['slots'], $preferredTime) !== null) : null)
            ?? array_find($days, static fn (array $day): bool => self::firstStart($day['slots']) !== null)
            ?? array_first($days);

        return $chosen['date'] ?? '';
    }

    /**
     * @param array<int, array{start: string, available: bool}> $slots
     */
    private static function firstStart(array $slots, ?string $time = null): ?string
    {
        $slot = array_find(
            $slots,
            static fn (array $slot): bool => $slot['available'] && ($time === null || substr($slot['start'], 11, 5) === $time),
        );

        return $slot['start'] ?? null;
    }
}
