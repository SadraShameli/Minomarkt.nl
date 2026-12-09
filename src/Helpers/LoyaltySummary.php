<?php

declare(strict_types=1);

namespace App\Helpers;

use App\Core\Config\OptionsRepository;
use App\Core\Config\Section\LoyaltyOptions;
use App\ThirdParty\Account\MagicLinkReturn;
use App\ThirdParty\Account\Sections\LoyaltySection;
use App\ThirdParty\Loyalty\LoyaltyAccount;
use App\ThirdParty\Loyalty\LoyaltyCouponCode;
use App\ThirdParty\Loyalty\LoyaltyRedemption;
use App\ThirdParty\Loyalty\PointsCalculator;

final readonly class LoyaltySummary
{
    public function __construct(
        public bool $programEnabled,
        public bool $isMember,
        public int $balance,
        public string $balanceValueHtml,
        public int $earnPoints,
        public string $earnValueHtml,
        public int $pointsToReward,
        public int $rewardPoints,
        public string $rewardValueHtml,
        public int $progressPercent,
        public bool $canRedeem,
        public string $redeemValueHtml,
        public bool $redeemApplied,
        public string $redeemCode,
        public string $accountUrl,
    ) {
    }

    public static function forCart(\WC_Cart $cart): self
    {
        $options = OptionsRepository::instance();
        $config = $options->loyalty();
        if (!$config->isEnabled()) {
            return self::disabled();
        }

        $earnPoints = (new PointsCalculator($config))->forCart($cart);
        $userId = get_current_user_id();
        if ($userId <= 0) {
            return self::guest($config, $earnPoints);
        }

        return self::member(
            $config,
            $userId,
            $earnPoints,
            (new LoyaltyRedemption($options))->redeemableValue(),
            self::hasLoyaltyCoupon($cart, $userId),
        );
    }

    private static function hasLoyaltyCoupon(\WC_Cart $cart, int $userId): bool
    {
        foreach ($cart->get_applied_coupons() as $code) {
            if (LoyaltyCouponCode::fromCode((string) $code)?->belongsTo($userId) === true) {
                return true;
            }
        }

        return false;
    }

    public static function forUser(int $userId): self
    {
        $config = OptionsRepository::instance()->loyalty();
        if (!$config->isEnabled()) {
            return self::disabled();
        }

        if ($userId <= 0) {
            return self::guest($config, 0);
        }

        return self::member($config, $userId, 0, 0.0, false);
    }

    public static function disabled(): self
    {
        return new self(
            programEnabled: false,
            isMember: false,
            balance: 0,
            balanceValueHtml: '',
            earnPoints: 0,
            earnValueHtml: '',
            pointsToReward: 0,
            rewardPoints: 0,
            rewardValueHtml: '',
            progressPercent: 0,
            canRedeem: false,
            redeemValueHtml: '',
            redeemApplied: false,
            redeemCode: '',
            accountUrl: '',
        );
    }

    /**
     * @return array{
     *     programEnabled: bool,
     *     isMember: bool,
     *     balance: int,
     *     balanceValueHtml: string,
     *     earnPoints: int,
     *     earnValueHtml: string,
     *     pointsToReward: int,
     *     rewardPoints: int,
     *     rewardValueHtml: string,
     *     progressPercent: int,
     *     canRedeem: bool,
     *     redeemValueHtml: string,
     *     redeemApplied: bool,
     *     redeemCode: string,
     *     accountUrl: string
     * }
     */
    public function toArray(): array
    {
        return [
            'programEnabled' => $this->programEnabled,
            'isMember' => $this->isMember,
            'balance' => $this->balance,
            'balanceValueHtml' => $this->balanceValueHtml,
            'earnPoints' => $this->earnPoints,
            'earnValueHtml' => $this->earnValueHtml,
            'pointsToReward' => $this->pointsToReward,
            'rewardPoints' => $this->rewardPoints,
            'rewardValueHtml' => $this->rewardValueHtml,
            'progressPercent' => $this->progressPercent,
            'canRedeem' => $this->canRedeem,
            'redeemValueHtml' => $this->redeemValueHtml,
            'redeemApplied' => $this->redeemApplied,
            'redeemCode' => $this->redeemCode,
            'accountUrl' => $this->accountUrl,
        ];
    }

    private static function guest(LoyaltyOptions $config, int $earnPoints): self
    {
        $rewardPoints = $config->minRedeemPoints();

        return new self(
            programEnabled: true,
            isMember: false,
            balance: 0,
            balanceValueHtml: '',
            earnPoints: max(0, $earnPoints),
            earnValueHtml: self::earnedValueHtml($config, $earnPoints),
            pointsToReward: $rewardPoints,
            rewardPoints: $rewardPoints,
            rewardValueHtml: self::priceHtml($rewardPoints * $config->pointValue()),
            progressPercent: 0,
            canRedeem: false,
            redeemValueHtml: '',
            redeemApplied: false,
            redeemCode: '',
            accountUrl: MagicLinkReturn::Checkout->accountUrl(),
        );
    }

    private static function member(LoyaltyOptions $config, int $userId, int $earnPoints, float $redeemValue, bool $redeemApplied): self
    {
        $balance = LoyaltyAccount::loadFor($userId)->balance();
        $rewardPoints = $config->minRedeemPoints();

        return new self(
            programEnabled: true,
            isMember: true,
            balance: $balance,
            balanceValueHtml: self::priceHtml($balance * $config->pointValue()),
            earnPoints: max(0, $earnPoints),
            earnValueHtml: self::earnedValueHtml($config, $earnPoints),
            pointsToReward: max(0, $rewardPoints - $balance),
            rewardPoints: $rewardPoints,
            rewardValueHtml: self::priceHtml($rewardPoints * $config->pointValue()),
            progressPercent: min(100, intdiv($balance * 100, max(1, $rewardPoints))),
            canRedeem: $redeemValue > 0,
            redeemValueHtml: self::priceHtml($redeemValue),
            redeemApplied: $redeemApplied,
            redeemCode: LoyaltyCouponCode::forUser($userId)->value,
            accountUrl: LoyaltySection::url(),
        );
    }

    private static function earnedValueHtml(LoyaltyOptions $config, int $points): string
    {
        return (string) wc_price(max(0, $points) * $config->pointValue());
    }

    private static function priceHtml(float $amount): string
    {
        return $amount > 0 ? (string) wc_price($amount) : '';
    }
}
