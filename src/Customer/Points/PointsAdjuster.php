<?php

declare(strict_types=1);

namespace App\Customer\Points;

use App\Core\Content\PostStatus;
use App\ThirdParty\ACF\PostTypes\PostTypeLoyaltyEntry;
use App\ThirdParty\Loyalty\LedgerEntryType;
use App\ThirdParty\Loyalty\LoyaltyAccount;
use App\ThirdParty\Loyalty\LoyaltyEntry;
use App\ThirdParty\Loyalty\LoyaltyLockUnavailable;

final readonly class PointsAdjuster
{
    public function apply(PointsAdjustment $adjustment): PointsAdjustmentResult
    {
        if (!PointsAdjustment::isValidDelta($adjustment->delta) || !PointsAdjustment::isValidReference($adjustment->reference)) {
            return PointsAdjustmentResult::refused(PointsAdjustmentStatus::Invalid);
        }

        if ($adjustment->userId <= 0 || get_userdata($adjustment->userId) === false) {
            return PointsAdjustmentResult::refused(PointsAdjustmentStatus::UnknownCustomer);
        }

        try {
            return LoyaltyAccount::withLock(
                $adjustment->userId,
                fn (LoyaltyAccount $account): PointsAdjustmentResult => $this->applyLocked($adjustment, $account),
            );
        } catch (LoyaltyLockUnavailable) {
            return PointsAdjustmentResult::refused(PointsAdjustmentStatus::Busy, LoyaltyAccount::loadFor($adjustment->userId)->balance());
        }
    }

    public function entryFor(string $reference): ?int
    {
        if (!PointsAdjustment::isValidReference($reference)) {
            return null;
        }

        $ids = get_posts([
            'post_type' => PostTypeLoyaltyEntry::$postTypeName,
            'post_status' => PostStatus::Any->value,
            'meta_key' => PostTypeLoyaltyEntry::REFERENCE_META,
            'meta_value' => $reference,
            'posts_per_page' => 1,
            'fields' => 'ids',
            'no_found_rows' => true,
            'cache_results' => false,
            'suppress_filters' => true,
        ]);

        $first = $ids[0] ?? null;
        $id = $first instanceof \WP_Post ? $first->ID : (int) $first;

        return $id > 0 ? $id : null;
    }

    private function applyLocked(PointsAdjustment $adjustment, LoyaltyAccount $account): PointsAdjustmentResult
    {
        $before = $account->balance();

        $existing = $this->entryFor($adjustment->reference);
        if ($existing !== null) {
            return PointsAdjustmentResult::refused(PointsAdjustmentStatus::Duplicate, $before, $existing);
        }

        if ($account->rawBalance() + $adjustment->delta < 0) {
            return PointsAdjustmentResult::refused(PointsAdjustmentStatus::InsufficientBalance, $before);
        }

        $account->append(new LoyaltyEntry(
            type: LedgerEntryType::ManualAdjustment,
            points: $adjustment->delta,
            orderId: 0,
            date: (string) current_time('mysql'),
            expiresAt: null,
        ));
        $account->persistTo($adjustment->userId);

        $entries = $account->entries();
        $last = end($entries);
        $entryId = $last instanceof LoyaltyEntry ? $last->postId : null;
        if ($entryId === null) {
            throw new \RuntimeException(sprintf('The Mino Punten correction %s for user %d was not saved.', $adjustment->reference, $adjustment->userId));
        }

        if (!update_field(PostTypeLoyaltyEntry::FIELD_REFERENCE, $adjustment->reference, $entryId)) {
            wp_delete_post($entryId, true);
            LoyaltyAccount::invalidateCache($adjustment->userId);

            throw new \RuntimeException(sprintf('Could not store reference %s on Mino Punten entry %d.', $adjustment->reference, $entryId));
        }

        return new PointsAdjustmentResult(PointsAdjustmentStatus::Applied, $before, $account->balance(), $entryId);
    }
}
