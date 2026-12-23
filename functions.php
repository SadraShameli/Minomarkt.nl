<?php

declare(strict_types=1);

namespace App;

require_once __DIR__ . '/vendor/autoload.php';

ini_set('error_log', defined('MINO_ERROR_LOG') ? (string) constant('MINO_ERROR_LOG') : __DIR__ . '/logs/debug.log');

new App();
