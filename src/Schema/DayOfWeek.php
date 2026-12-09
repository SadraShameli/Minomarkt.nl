<?php

declare(strict_types=1);

namespace App\Schema;

enum DayOfWeek: string
{
    case MONDAY = 'https://schema.org/Monday';

    case TUESDAY = 'https://schema.org/Tuesday';

    case WEDNESDAY = 'https://schema.org/Wednesday';

    case THURSDAY = 'https://schema.org/Thursday';

    case FRIDAY = 'https://schema.org/Friday';

    case SATURDAY = 'https://schema.org/Saturday';

    case SUNDAY = 'https://schema.org/Sunday';

    public static function fromDutchKey(string $key): ?self
    {
        return match (strtolower(trim($key))) {
            'maandag' => self::MONDAY,
            'dinsdag' => self::TUESDAY,
            'woensdag' => self::WEDNESDAY,
            'donderdag' => self::THURSDAY,
            'vrijdag' => self::FRIDAY,
            'zaterdag' => self::SATURDAY,
            'zondag' => self::SUNDAY,
            default => null,
        };
    }

    public static function fromIsoNumber(int $number): self
    {
        return match ($number) {
            1 => self::MONDAY,
            2 => self::TUESDAY,
            3 => self::WEDNESDAY,
            4 => self::THURSDAY,
            5 => self::FRIDAY,
            6 => self::SATURDAY,
            7 => self::SUNDAY,
            default => throw new \ValueError(sprintf('Invalid ISO-8601 day number: %d', $number)),
        };
    }

    public function isoNumber(): int
    {
        return match ($this) {
            self::MONDAY => 1,
            self::TUESDAY => 2,
            self::WEDNESDAY => 3,
            self::THURSDAY => 4,
            self::FRIDAY => 5,
            self::SATURDAY => 6,
            self::SUNDAY => 7,
        };
    }

    public static function today(): self
    {
        return self::fromIsoNumber((int) wp_date('N'));
    }

    public function dutchKey(): string
    {
        return match ($this) {
            self::MONDAY => 'maandag',
            self::TUESDAY => 'dinsdag',
            self::WEDNESDAY => 'woensdag',
            self::THURSDAY => 'donderdag',
            self::FRIDAY => 'vrijdag',
            self::SATURDAY => 'zaterdag',
            self::SUNDAY => 'zondag',
        };
    }
}
