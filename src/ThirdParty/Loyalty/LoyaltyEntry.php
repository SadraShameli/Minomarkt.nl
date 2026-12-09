<?php

declare(strict_types=1);

namespace App\ThirdParty\Loyalty;

use App\ThirdParty\ACF\PostTypes\PostTypeLoyaltyEntry;

final readonly class LoyaltyEntry
{
    public function __construct(
        public LedgerEntryType $type,
        public int $points,
        public int $orderId,
        public string $date,
        public ?string $expiresAt,
        public ?int $postId = null,
    ) {
    }

    public static function fromPost(\WP_Post $post): ?self
    {
        $type = LedgerEntryType::tryFrom((string) get_field(PostTypeLoyaltyEntry::FIELD_TYPE, $post->ID, false));
        if ($type === null) {
            return null;
        }

        $expiresAt = get_field(PostTypeLoyaltyEntry::FIELD_EXPIRES_AT, $post->ID, false);

        return new self(
            type: $type,
            points: (int) get_field(PostTypeLoyaltyEntry::FIELD_POINTS, $post->ID, false),
            orderId: (int) get_field(PostTypeLoyaltyEntry::FIELD_ORDER_ID, $post->ID, false),
            date: $post->post_date,
            expiresAt: is_string($expiresAt) && $expiresAt !== '' ? $expiresAt : null,
            postId: $post->ID,
        );
    }
}
