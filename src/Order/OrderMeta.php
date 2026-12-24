<?php

declare(strict_types=1);

namespace App\Order;

enum OrderMeta: string
{
    case PICKUP_NOTES = '_mino_pickup_notes';

    case PICKUP_SLOT_START = '_mino_pickup_slot_start';

    case PICKUP_SLOT_END = '_mino_pickup_slot_end';

    case PICKUP_HOLD_UNTIL = '_mino_pickup_hold_until';

    case OPTION_STOCK_MANAGED = '_mino_option_stock_managed';

    case OPTION_STOCK_REVIEW = '_mino_option_stock_review';

    case OPTION_REFUND_RESTOCK = '_mino_option_refund_restock';

    case REFUNDED_ITEM_ID = '_refunded_item_id';

    case COLLECTOR_NAME = '_mino_pickup_collector_name';

    case COLLECTOR_PHONE = '_mino_pickup_collector_phone';

    case READY_DISPATCHED = '_mino_ready_dispatched';

    case LEGACY_TELEGRAM_MESSAGES = '_mino_telegram_messages';

    case CHAT_MESSAGES = '_mino_chat_messages';

    case CHAT_RESYNC_AT = '_mino_chat_resync_at';

    case HAS_STAFF_NOTE = '_mino_has_staff_note';

    case LEGACY_HAS_STAFF_NOTE = '_mino_has_telegram_note';

    case REPORTED_PAYMENTS = '_mino_reported_payments';

    case ACCOUNT_LINK_PENDING = '_mino_account_link_pending';

    case ITEM_OPTIONS = '_mino_options';

    case ITEM_PACKAGE = '_mino_package';

    case PRINT_PENDING = '_mino_print_pending';

    case PRINT_SUBMITTED_AT = '_mino_printed_at';

    case PICKUP_REMINDER_SENT = '_mino_pickup_reminder_sent';

    case STAFF_PREP_ALERTED = '_mino_staff_prep_alerted';

    case STAFF_OVERDUE_ALERTED = '_mino_staff_overdue_alerted';

    case ORDER_ORIGIN = '_mino_order_origin';

    case BULK_CLOSED = '_mino_bulk_closed';

    case ITEM_DEPOSIT_UNIT = '_mino_deposit_unit';

    case DEPOSIT_MODE = '_mino_deposit_mode';

    case MARKETING_NOTICE_SHOWN_AT = '_mino_marketing_notice_at';

    case MARKETING_OBJECTIONS = '_mino_marketing_objections';

    case REVIEW_REQUEST_OUTCOME = '_mino_review_request_outcome';

    case REVIEW_REQUEST_AT = '_mino_review_request_at';

    case ACCOUNT_OPT_IN = '_mino_account_opt_in';

    case DEPOSIT_FEE_ITEM = '_mino_deposit_fee';

    case LOYALTY_MANAGED = '_mino_loyalty_managed';

    case LOYALTY_POINT_VALUE = '_mino_loyalty_point_value';
}
