<?php

declare(strict_types=1);

namespace App\Forms;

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

    public function autocomplete(): string
    {
        return match ($this) {
            self::Email => 'email',
            self::Phone => 'tel',
            self::Date => 'off',
            default => '',
        };
    }

    public function invalidMessage(string $minimum): string
    {
        return match (true) {
            $this === self::Email => __('Vul een geldig e-mailadres in.', 'minomarkt'),
            $this === self::Number && $minimum !== '' => sprintf(__('Vul een getal vanaf %s in.', 'minomarkt'), $minimum),
            default => '',
        };
    }
}
