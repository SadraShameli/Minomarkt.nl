<?php

declare(strict_types=1);

namespace Minomarkt\Storefront;

use App\ThirdParty\Analytics\Measuring;

if (!defined('ABSPATH')) {
    exit;
}

add_filter('woocommerce_gla_disable_gtag_tracking', static function (bool $disabled): bool {
    if ($disabled || is_admin() || wp_doing_cron()) {
        return $disabled;
    }

    require_once get_template_directory() . '/src/Core/EnvironmentType.php';
    require_once get_template_directory() . '/src/ThirdParty/Analytics/Measuring.php';
    if (!Measuring::isOn()) {
        return true;
    }

    $account = get_option('gla_ads_account_state');

    return defined('GTM4WP_VERSION') && is_array($account) && ($account['billing']['status'] ?? null) === -1
        && !get_option('gla_ads_setup_completed_at');
});
