<?php

declare(strict_types=1);

namespace App\ThirdParty\Account\View;

use App\Helpers\HtmlText;

final class LoyaltyAmount
{
    private const string MINUS = '–';

    public static function points(int $points): string
    {
        return match (true) {
            $points > 0 => '+' . $points,
            $points < 0 => self::MINUS . abs($points),
            default => '0',
        };
    }

    public static function value(int $points, float $pointValue): string
    {
        return $pointValue > 0 ? self::money($points * $pointValue) : '';
    }

    public static function money(float $amount): string
    {
        return ($amount < 0 ? self::MINUS : '') . HtmlText::plain(wc_price(abs($amount)));
    }

    public static function exactMoney(float $amount): string
    {
        $fraction = strrchr(wc_format_decimal((string) $amount, false, true), '.');
        $decimals = $fraction === false ? 0 : strlen($fraction) - 1;

        return HtmlText::plain(wc_price($amount, ['decimals' => max(wc_get_price_decimals(), $decimals)]));
    }
}
