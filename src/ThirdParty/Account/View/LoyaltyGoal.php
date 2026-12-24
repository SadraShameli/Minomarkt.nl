<?php

declare(strict_types=1);

namespace App\ThirdParty\Account\View;

use App\Core\Config\Section\LoyaltyOptions;
use App\ThirdParty\Loyalty\MaxRedeemMode;

final readonly class LoyaltyGoal
{
    private const SLICES = 10;

    private function __construct(
        public int $target,
        public int $reached,
        public int $slices,
        public string $text,
    ) {
    }

    public static function of(LoyaltyOptions $options, int $balance, float $redeemableValue): self
    {
        $target = self::isRedeemable($options) ? $options->minRedeemPoints() : 0;

        return new self(
            target: $target,
            reached: min($balance, $target),
            slices: self::slices($balance, $target),
            text: self::text($options, $balance, $redeemableValue),
        );
    }

    public static function reward(LoyaltyOptions $options): string
    {
        $value = $options->minRedeemPoints() * $options->pointValue();
        $reward = match ($options->maxRedeemMode()) {
            MaxRedeemMode::None => $value,
            MaxRedeemMode::Fixed => min($value, $options->maxRedeemValue()),
            MaxRedeemMode::Percent => 0.0,
        };

        return $reward > 0 ? LoyaltyAmount::money($reward) : '';
    }

    public static function isRedeemable(LoyaltyOptions $options): bool
    {
        return $options->pointValue() > 0
            && ($options->maxRedeemMode() === MaxRedeemMode::None || $options->maxRedeemValue() > 0);
    }

    private static function slices(int $balance, int $target): int
    {
        if ($balance <= 0) {
            return 0;
        }

        return $balance >= $target ? self::SLICES : max(1, intdiv($balance * self::SLICES, $target));
    }

    private static function text(LoyaltyOptions $options, int $balance, float $redeemableValue): string
    {
        if (!self::isRedeemable($options)) {
            return '';
        }

        $missing = $options->minRedeemPoints() - $balance;
        if ($missing > 0) {
            $reward = self::reward($options);

            return $reward !== ''
                ? sprintf(_n('Nog %1$d punt tot %2$s korting.', 'Nog %1$d punten tot %2$s korting.', $missing, 'minomarkt'), $missing, $reward)
                : sprintf(_n('Nog %d punt tot korting.', 'Nog %d punten tot korting.', $missing, 'minomarkt'), $missing);
        }

        if ($balance <= 0) {
            return '';
        }

        return $redeemableValue > 0
            ? sprintf(__('Je kunt nu %s korting inwisselen bij het afrekenen.', 'minomarkt'), LoyaltyAmount::money($redeemableValue))
            : __('Je hebt genoeg punten voor korting. Wissel ze in bij het afrekenen.', 'minomarkt');
    }
}
