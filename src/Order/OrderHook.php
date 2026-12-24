<?php

declare(strict_types=1);

namespace App\Order;

enum OrderHook: string
{
    case STATUS_CHANGED = 'woocommerce_order_status_changed';

    case STATUS_PREPARING = 'woocommerce_order_status_preparing';

    case STATUS_READY_PICKUP = 'woocommerce_order_status_ready-pickup';

    case STATUS_PICKED_UP = 'woocommerce_order_status_picked-up';

    case STATUS_COMPLETED = 'woocommerce_order_status_completed';

    case STATUS_NO_SHOW = 'woocommerce_order_status_no-show';

    case STATUS_CANCELLED = 'woocommerce_order_status_cancelled';

    case STATUS_REFUNDED = 'woocommerce_order_status_refunded';

    case PENDING_TO_PROCESSING = 'woocommerce_order_status_pending_to_processing';

    case FAILED_TO_PROCESSING = 'woocommerce_order_status_failed_to_processing';

    case ON_HOLD_TO_PROCESSING = 'woocommerce_order_status_on-hold_to_processing';

    case CANCELLED_TO_PROCESSING = 'woocommerce_order_status_cancelled_to_processing';

    case DELETED = 'woocommerce_delete_order';

    case SLOT_CHANGED = 'mino_order_slot_changed';

    case CARD_STALE = 'mino_order_card_stale';

    case REFUND_FAILED = 'mino_order_refund_failed';

    case GUEST_CLAIMED = 'mino_order_guest_claimed';

    public function notification(): string
    {
        return $this->value . '_notification';
    }

    /**
     * @return list<self>
     */
    public static function handedOver(): array
    {
        return [self::STATUS_PICKED_UP, self::STATUS_COMPLETED];
    }

    /**
     * @return list<self>
     */
    public static function processingTransitions(): array
    {
        return [
            self::PENDING_TO_PROCESSING,
            self::FAILED_TO_PROCESSING,
            self::ON_HOLD_TO_PROCESSING,
            self::CANCELLED_TO_PROCESSING,
        ];
    }
}
