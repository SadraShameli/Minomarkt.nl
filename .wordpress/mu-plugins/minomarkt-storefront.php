<?php

declare(strict_types=1);

namespace Minomarkt\Storefront;

if (!defined('ABSPATH')) {
    exit;
}

add_filter('woocommerce_gla_disable_gtag_tracking', static function (bool $disabled): bool {
    if ($disabled || is_admin() || wp_doing_cron() || !defined('GTM4WP_VERSION')) {
        return $disabled;
    }

    $account = get_option('gla_ads_account_state');

    return is_array($account) && ($account['billing']['status'] ?? null) === -1
        && !get_option('gla_ads_setup_completed_at');
});
