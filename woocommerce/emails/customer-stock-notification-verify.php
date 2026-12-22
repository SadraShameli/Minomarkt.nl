<?php

defined('ABSPATH') || exit;

use App\ThirdParty\Woo\WooEmailTemplate;

echo WooEmailTemplate::CustomerStockNotificationVerify->render($args);
