<?php

declare(strict_types=1);

namespace App\ThirdParty\Woo;

use App\Core\Content\PostStatus;

final readonly class CouponSummary
{
    public function __construct(
        public int $id,
        public string $code,
        public ?CouponType $type,
        public float $amount,
        public int $usageCount,
        public ?int $usageLimit,
        public ?\DateTimeImmutable $expiresAt,
        public ?float $minimumSpend,
        public ?\DateTimeImmutable $createdAt = null,
        public bool $published = true,
    ) {
    }

    public static function fromCoupon(\WC_Coupon $coupon): self
    {
        $expires = $coupon->get_date_expires();
        $created = $coupon->get_date_created();
        $limit = (int) $coupon->get_usage_limit();
        $minimum = (float) $coupon->get_minimum_amount();

        return new self(
            id: (int) $coupon->get_id(),
            code: (string) $coupon->get_code(),
            type: CouponType::tryFrom((string) $coupon->get_discount_type()),
            amount: (float) $coupon->get_amount(),
            usageCount: (int) $coupon->get_usage_count(),
            usageLimit: $limit > 0 ? $limit : null,
            expiresAt: $expires instanceof \WC_DateTime ? (new \DateTimeImmutable('@' . $expires->getTimestamp()))->setTimezone(wp_timezone()) : null,
            minimumSpend: $minimum > 0 ? $minimum : null,
            createdAt: $created instanceof \WC_DateTime ? \DateTimeImmutable::createFromInterface($created) : null,
            published: $coupon->get_status('edit') === PostStatus::Publish->value,
        );
    }

    public function isExpired(\DateTimeImmutable $now): bool
    {
        return $this->expiresAt !== null && $this->expiresAt->getTimestamp() < $now->getTimestamp();
    }

    public function isUsedUp(): bool
    {
        return $this->usageLimit !== null && $this->usageCount >= $this->usageLimit;
    }

    public function isActive(\DateTimeImmutable $now): bool
    {
        return $this->published && !$this->isExpired($now) && !$this->isUsedUp();
    }
}
