<?php

declare(strict_types=1);

namespace App\ThirdParty\Checkout;

enum CheckoutRejection: string
{
    case ShoppingDisabled = 'shopping_disabled';

    case PickupSlotMissing = 'pickup_slot_missing';

    case PickupSlotInvalid = 'pickup_slot_invalid';

    case PickupSlotFull = 'pickup_slot_full';

    case PickupSlotNotOffered = 'pickup_slot_not_offered';

    case PickupAckMissing = 'pickup_ack_missing';

    case InvalidPhone = 'invalid_phone';

    case OrderLimit = 'order_limit';

    case PreorderCartIssue = 'preorder_cart_issue';

    case RateLimited = 'rate_limited';

    case CouponUsageLimit = 'coupon_usage_limit';

    /**
     * @param array<string, string> $data
     * @return array<string, string>
     */
    public function noticeData(array $data = []): array
    {
        return $data + ['reason' => $this->value];
    }
}
