<?php

declare(strict_types=1);

namespace App\Core;

interface Bootable
{
    public function boot(): void;
}
