<?php

declare(strict_types=1);

if (!defined('ABSPATH') || !in_array(wp_get_environment_type(), ['local', 'development'], true)) {
    return;
}

require_once WP_CONTENT_DIR . '/themes/minomarkt/vendor/autoload.php';

App\Helpers\WordPressAuthentication::ensureDevelopmentSecureKey();
