<?php

declare(strict_types=1);

namespace App\Admin\Action;

use App\Admin\Interaction\CallbackCode;
use App\Admin\Interaction\CallbackCodeIndex;

enum AdminActionKey: string implements CallbackCode
{
    case OrderStatusTransition = 'order_status_transition';

    case OrderCancel = 'order_cancel';

    case OrderDelay = 'order_delay';

    case OrderNoteAdd = 'order_note_add';

    case PickupAllConfirm = 'pickup_all_confirm';

    case AvailabilityToggle = 'availability_toggle';

    case PickupClose = 'pickup_close';

    case PickupReopen = 'pickup_reopen';

    case CacheClear = 'cache_clear';

    case WebhookResync = 'webhook_resync';

    case CommandMenuSync = 'command_menu_sync';

    case CouponCreate = 'coupon_create';

    case CouponDeactivate = 'coupon_deactivate';

    case LoyaltyAdjust = 'loyalty_adjust';

    case PrintRequeue = 'print_requeue';

    case ReceiptExport = 'receipt_export';

    case PickupReschedule = 'pickup_reschedule';

    case FormEntryUpdate = 'form_entry_update';

    case SalesRange = 'sales_range';

    case SalesExport = 'sales_export';

    public function code(): string
    {
        return match ($this) {
            self::OrderStatusTransition => 'os',
            self::OrderCancel => 'ox',
            self::OrderDelay => 'od',
            self::OrderNoteAdd => 'nt',
            self::PickupAllConfirm => 'pa',
            self::AvailabilityToggle => 'av',
            self::PickupClose => 'pc',
            self::PickupReopen => 'po',
            self::CacheClear => 'cc',
            self::WebhookResync => 'wr',
            self::CommandMenuSync => 'cm',
            self::CouponCreate => 'cp',
            self::CouponDeactivate => 'cd',
            self::LoyaltyAdjust => 'la',
            self::PrintRequeue => 'pr',
            self::ReceiptExport => 'pe',
            self::PickupReschedule => 'ps',
            self::FormEntryUpdate => 'fe',
            self::SalesRange => 'sr',
            self::SalesExport => 'se',
        };
    }

    public static function fromCode(string $code): ?self
    {
        $key = CallbackCodeIndex::find(self::cases(), $code);

        return $key instanceof self ? $key : null;
    }
}
