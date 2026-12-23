<?php

declare(strict_types=1);

namespace App\ThirdParty\Analytics;

enum AnalyticsOrderMeta: string
{
    case CLIENT_ID = '_mino_ga_client_id';

    case SESSION_ID = '_mino_ga_session_id';

    case CONSENT_GRANTED = '_mino_ga_consent';

    case ORDER_PLACED_SENT = '_mino_ga_order_placed_sent';

    case PURCHASE_SENT = '_mino_ga_purchase_sent';

    public static function forgetVisitor(\WC_Order $order): void
    {
        foreach ([self::CLIENT_ID, self::SESSION_ID, self::CONSENT_GRANTED] as $meta) {
            $order->delete_meta_data($meta->value);
        }
    }

    public static function sentFlag(Ga4Event $event): self
    {
        return match ($event) {
            Ga4Event::OrderPlaced => self::ORDER_PLACED_SENT,
            Ga4Event::Purchase => self::PURCHASE_SENT,
        };
    }
}
