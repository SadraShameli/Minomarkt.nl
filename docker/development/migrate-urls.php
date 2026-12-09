<?php

declare(strict_types=1);

use App\Development\DevelopmentUrlMigration;

require_once __DIR__ . '/bootstrap.php';

(new DevelopmentUrlMigration())->run();
