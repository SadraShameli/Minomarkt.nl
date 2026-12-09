<?php

declare(strict_types=1);

namespace App\Core;

use App\Core\Composition\ApplicationModules;

final class Kernel
{
    public function boot(): void
    {
        ApplicationModules::registry()->boot();
    }
}
