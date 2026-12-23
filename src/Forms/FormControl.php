<?php

declare(strict_types=1);

namespace App\Forms;

use App\Customer\EmailAddress;

enum FormControl: string
{
    case Text = 'text';
    case Email = 'email';
    case Phone = 'phone';
    case Number = 'number';
    case Date = 'date';
    case Time = 'time';
    case Select = 'select';
    case Textarea = 'textarea';
    case Consent = 'consent';

    public const string DATE_PATTERN = 'd/m/y';

    private const string DATE_SHOWN = 'd/m/Y';

    private const string DATE_STORED = 'Y-m-d';

    private const int LONGEST_LINE = 200;

    private const int LONGEST_TEXT = 5000;

    public function autocomplete(): string
    {
        return match ($this) {
            self::Email => 'email',
            self::Phone => 'tel',
            self::Date => 'off',
            default => '',
        };
    }

    public function longest(): int
    {
        return match ($this) {
            self::Textarea => self::LONGEST_TEXT,
            self::Email => EmailAddress::LONGEST,
            default => self::LONGEST_LINE,
        };
    }

    public function stored(string $value): ?string
    {
        if ($this !== self::Date) {
            return $value;
        }

        $date = \DateTimeImmutable::createFromFormat('!' . self::DATE_SHOWN, $value);

        return $date !== false && $date->format(self::DATE_SHOWN) === $value ? $date->format(self::DATE_STORED) : null;
    }

    public function shown(string $value): string
    {
        $date = $this === self::Date ? \DateTimeImmutable::createFromFormat('!' . self::DATE_STORED, $value) : false;

        return $date !== false ? $date->format(self::DATE_SHOWN) : $value;
    }
}
