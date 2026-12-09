<?php

declare(strict_types=1);

namespace App\Core\Config\Section;

use App\ThirdParty\Loyalty\ExpiryMode;
use App\ThirdParty\Loyalty\MaxRedeemMode;
use App\ThirdParty\Loyalty\RoundingMode;

final readonly class LoyaltyOptions
{
    /**
     * @param array<string, mixed> $data
     */
    public function __construct(private array $data)
    {
    }

    public function isEnabled(): bool
    {
        return !empty($this->data['loyalty_enabled']);
    }

    public function earnRate(): float
    {
        return max(0.0, (float) ($this->data['loyalty_earn_rate'] ?? 1.0));
    }

    public function rounding(): RoundingMode
    {
        return RoundingMode::fromValue((string) ($this->data['loyalty_rounding'] ?? 'floor'));
    }

    public function pointValue(): float
    {
        return max(0.0, (float) ($this->data['loyalty_point_value'] ?? 0.05));
    }

    public function minRedeemPoints(): int
    {
        return max(0, (int) ($this->data['loyalty_min_redeem_points'] ?? 100));
    }

    public function maxRedeemMode(): MaxRedeemMode
    {
        return MaxRedeemMode::fromValue((string) ($this->data['loyalty_max_redeem_mode'] ?? 'none'));
    }

    public function maxRedeemValue(): float
    {
        return max(0.0, (float) ($this->data['loyalty_max_redeem_value'] ?? 0.0));
    }

    public function expiryMode(): ExpiryMode
    {
        return ExpiryMode::fromValue((string) ($this->data['loyalty_expiry_mode'] ?? 'never'));
    }

    public function expiryDays(): int
    {
        return max(1, (int) ($this->data['loyalty_expiry_days'] ?? 365));
    }

    public function reverseOnCancel(): bool
    {
        return !empty($this->data['loyalty_reverse_on_cancel']);
    }
}
