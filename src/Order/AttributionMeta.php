<?php

declare(strict_types=1);

namespace App\Order;

enum AttributionMeta: string
{
    case SOURCE_TYPE = '_wc_order_attribution_source_type';

    case UTM_SOURCE = '_wc_order_attribution_utm_source';

    case UTM_MEDIUM = '_wc_order_attribution_utm_medium';

    case UTM_CAMPAIGN = '_wc_order_attribution_utm_campaign';

    case REFERRER = '_wc_order_attribution_referrer';

    case USER_AGENT = '_wc_order_attribution_user_agent';
}
