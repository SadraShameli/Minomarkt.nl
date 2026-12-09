<?php

declare(strict_types=1);

namespace App;

use App\Core\Kernel;

final class App
{
    public function __construct()
    {
        (new Kernel())->boot();
    }
}
