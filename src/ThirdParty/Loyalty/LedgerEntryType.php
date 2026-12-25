<?php

declare(strict_types=1);

namespace App\ThirdParty\Loyalty;

enum LedgerEntryType: string
{
    case Earned = 'earned';
    case Redeemed = 'redeemed';
    case Reversed = 'reversed';
    case Restored = 'restored';
    case Expired = 'expired';
    case ManualAdjustment = 'manual_adjustment';

    public function label(): string
    {
        return match ($this) {
            self::Earned => __('Gespaard', 'minomarkt'),
            self::Redeemed => __('Ingewisseld', 'minomarkt'),
            self::Reversed => __('Teruggedraaid', 'minomarkt'),
            self::Restored => __('Teruggeboekt', 'minomarkt'),
            self::Expired => __('Vervallen', 'minomarkt'),
            self::ManualAdjustment => __('Correctie', 'minomarkt'),
        };
    }

    public function icon(): string
    {
        return match ($this) {
            self::Earned => 'line/coin',
            self::Redeemed => 'line/cart',
            self::Reversed, self::Restored => 'line/back',
            self::Expired => 'line/calendar',
            self::ManualAdjustment => 'line/info',
        };
    }
}
