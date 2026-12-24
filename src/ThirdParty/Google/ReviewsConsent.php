<?php

declare(strict_types=1);

namespace App\ThirdParty\Google;

use App\Consent\ConsentChoice;
use App\Consent\ConsentKind;
use App\Core\Bootable;
use App\ThirdParty\Analytics\Measuring;

final class ReviewsConsent implements Bootable
{
    private const string PRINT_HOOK = 'wp_head';

    private const int BEFORE_PLUGIN = 0;

    private const string OPTION_FILTER = 'option_gla_google_customer_reviews';

    public function boot(): void
    {
        add_action(self::PRINT_HOOK, [$this, 'waitForConsent'], self::BEFORE_PLUGIN);
    }

    public function waitForConsent(): void
    {
        if (!Measuring::isOn() || !is_order_received_page() || !ConsentChoice::ofVisitor()->allows(ConsentKind::Marketing)) {
            add_filter(self::OPTION_FILTER, '__return_empty_array');
        }
    }
}
