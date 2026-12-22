<?php

defined('ABSPATH') || exit;

use App\ThirdParty\Woo\WooEmailTemplate;

echo WooEmailTemplate::AdminOrderWithdrawalRequested->render($args);
