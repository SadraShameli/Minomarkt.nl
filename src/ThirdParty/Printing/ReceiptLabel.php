<?php

declare(strict_types=1);

namespace App\ThirdParty\Printing;

enum ReceiptLabel: string
{
    case Order = 'orderLabel';
    case Total = 'totalLabel';
    case Note = 'noteLabel';
    case Quantity = 'qtyHeading';
    case Item = 'itemHeading';
    case Amount = 'amountHeading';
    case Test = 'testBody';

    public function label(): string
    {
        return match ($this) {
            self::Order => __('Bestelling', 'minomarkt'),
            self::Total => __('Totaal', 'minomarkt'),
            self::Note => __('Opmerking', 'minomarkt'),
            self::Quantity => __('#', 'minomarkt'),
            self::Item => __('Item', 'minomarkt'),
            self::Amount => __('Bedrag', 'minomarkt'),
            self::Test => __('Bonprinter werkt.', 'minomarkt'),
        };
    }

    /** @return array<string, string> */
    public static function forTemplate(): array
    {
        $labels = [];
        foreach (self::cases() as $label) {
            $labels[$label->value] = $label->label();
        }

        return $labels;
    }
}
