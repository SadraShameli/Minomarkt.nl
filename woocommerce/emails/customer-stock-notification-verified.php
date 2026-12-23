<?php

declare(strict_types=1);

defined('ABSPATH') || exit;

use App\ThirdParty\Woo\WooEmailTemplate;

echo WooEmailTemplate::CustomerStockNotificationVerified->render($args);
