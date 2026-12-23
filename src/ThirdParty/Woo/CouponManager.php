<?php

declare(strict_types=1);

namespace App\ThirdParty\Woo;

use App\Core\Config\OptionsRepository;
use App\Core\Content\PostStatus;
use App\Core\Content\PostType;
use App\Helpers\DatabaseLock;
use App\Helpers\DatabaseLockScope;
use App\ThirdParty\Loyalty\LoyaltyCouponCode;

final readonly class CouponManager
{
    public const CODE_PATTERN = '/^[a-z0-9][a-z0-9_-]{2,31}$/';

    private const MIN_USAGE_LIMIT = 1;

    private const POST_TYPE = PostType::Coupon->value;

    private const LOG_FORMAT = '[Mino coupon] %s: %s';

    public static function normalizeCode(string $code): string
    {
        return (string) wc_format_coupon_code(strtolower(trim($code)));
    }

    public static function isValidCode(string $code): bool
    {
        return preg_match(self::CODE_PATTERN, $code) === 1 && LoyaltyCouponCode::fromCode($code) === null;
    }

    public static function isValidUsageLimit(?int $usageLimit): bool
    {
        return $usageLimit === null || $usageLimit >= self::MIN_USAGE_LIMIT;
    }

    public static function isValidMinimumSpend(?float $minimumSpend): bool
    {
        return $minimumSpend === null || $minimumSpend > 0;
    }

    public static function isValid(CouponRequest $request): bool
    {
        return self::isValidCode(self::normalizeCode($request->code))
            && $request->type->allows($request->amount)
            && self::isValidUsageLimit($request->usageLimit)
            && self::isValidMinimumSpend($request->minimumSpend);
    }

    public function create(CouponRequest $request): CouponCreateResult
    {
        $code = self::normalizeCode($request->code);
        if (!self::isValid($request)) {
            return new CouponCreateResult(CouponCreateStatus::Invalid, $code);
        }

        return DatabaseLock::run(
            DatabaseLockScope::Coupon,
            $code,
            function () use ($code, $request): CouponCreateResult {
                try {
                    return $this->createLocked($code, $request);
                } catch (\Throwable $e) {
                    error_log(sprintf(self::LOG_FORMAT, $code, $e->getMessage()));

                    return new CouponCreateResult(CouponCreateStatus::Failed, $code);
                }
            },
            static fn (): CouponCreateResult => new CouponCreateResult(CouponCreateStatus::Busy, $code),
        );
    }

    public function exists(string $code): bool
    {
        return $this->idFor(self::normalizeCode($code)) !== null;
    }

    public function find(string $code): ?CouponSummary
    {
        $id = $this->idFor(self::normalizeCode($code));

        return $id !== null ? CouponSummary::fromCoupon(new \WC_Coupon($id)) : null;
    }

    public function findById(int $id): ?CouponSummary
    {
        $post = $id > 0 ? get_post($id) : null;
        if (!$post instanceof \WP_Post || $post->post_type !== self::POST_TYPE || !in_array($post->post_status, [PostStatus::Publish->value, PostStatus::Draft->value], true)) {
            return null;
        }

        return CouponSummary::fromCoupon(new \WC_Coupon($id));
    }

    public function canDeactivate(CouponSummary $coupon, \DateTimeImmutable $now): bool
    {
        return $coupon->isActive($now)
            && LoyaltyCouponCode::fromCode($coupon->code) === null
            && !wc_is_same_coupon($coupon->code, OptionsRepository::instance()->welcomeOffer()->couponCode())
            && wc_get_coupon_id_by_code($coupon->code) === $coupon->id
            && wc_get_coupon_id_by_code($coupon->code, $coupon->id) === 0;
    }

    public function deactivate(int $id, string $expectedCode): CouponDeactivateStatus
    {
        return DatabaseLock::run(
            DatabaseLockScope::Coupon,
            self::normalizeCode($expectedCode),
            function () use ($id, $expectedCode): CouponDeactivateStatus {
                wp_cache_delete($id, 'posts');
                wp_cache_delete($id, 'post_meta');
                $summary = $this->findById($id);
                if ($summary === null || $summary->code !== $expectedCode || !$this->canDeactivate($summary, new \DateTimeImmutable('now', wp_timezone()))) {
                    return CouponDeactivateStatus::Ineligible;
                }

                $coupon = new \WC_Coupon($id);
                $coupon->set_status(PostStatus::Draft->value);
                $coupon->save();

                return get_post_status($id) === PostStatus::Draft->value ? CouponDeactivateStatus::Deactivated : CouponDeactivateStatus::Failed;
            },
            static fn (): CouponDeactivateStatus => CouponDeactivateStatus::Failed,
        );
    }

    /** @return list<CouponSummary> */
    public function browse(?\DateTimeImmutable $activeAt = null): array
    {
        $statuses = $activeAt === null ? [PostStatus::Publish->value, PostStatus::Draft->value] : [PostStatus::Publish->value];
        $coupons = $this->listed($statuses, -1);

        return $activeAt === null
            ? $coupons
            : array_values(array_filter($coupons, static fn (CouponSummary $coupon): bool => $coupon->isActive($activeAt)));
    }

    /**
     * @return list<CouponSummary>
     */
    public function list(int $limit = 20): array
    {
        return $this->listed([PostStatus::Publish->value], max(1, $limit));
    }

    /**
     * @param list<string> $statuses
     * @return list<CouponSummary>
     */
    private function listed(array $statuses, int $limit): array
    {
        $ids = get_posts([
            'post_type' => self::POST_TYPE,
            'post_status' => $statuses,
            'posts_per_page' => $limit,
            'orderby' => ['date' => 'DESC', 'ID' => 'DESC'],
            'order' => 'DESC',
            'fields' => 'ids',
            'no_found_rows' => true,
        ]);

        $coupons = [];
        foreach ($ids as $id) {
            $coupons[] = CouponSummary::fromCoupon(new \WC_Coupon($id instanceof \WP_Post ? $id->ID : (int) $id));
        }

        return $coupons;
    }

    private function createLocked(string $code, CouponRequest $request): CouponCreateResult
    {
        $existing = $this->idFor($code);
        if ($existing !== null) {
            return new CouponCreateResult(CouponCreateStatus::CodeTaken, $code, $existing);
        }

        $couponId = $this->persist($code, $request);

        return $couponId > 0
            ? new CouponCreateResult(CouponCreateStatus::Created, $code, $couponId)
            : new CouponCreateResult(CouponCreateStatus::Failed, $code);
    }

    private function persist(string $code, CouponRequest $request): int
    {
        $coupon = new \WC_Coupon();
        $coupon->set_code($code);
        $coupon->set_discount_type($request->type->value);
        $coupon->set_amount(wc_format_decimal($request->amount));
        $coupon->set_usage_limit($request->usageLimit ?? 0);
        $coupon->set_date_expires($request->expiresAt?->setTimezone(wp_timezone())->setTime(23, 59, 59)->getTimestamp());
        $coupon->set_minimum_amount($request->minimumSpend !== null ? wc_format_decimal($request->minimumSpend) : '');
        $coupon->set_description($request->description);

        return (int) $coupon->save();
    }

    private function idFor(string $code): ?int
    {
        $id = wc_get_coupon_id_by_code($code);

        return $id > 0 ? $id : null;
    }
}
