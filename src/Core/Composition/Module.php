<?php

declare(strict_types=1);

namespace App\Core\Composition;

abstract class Module
{
    abstract public function boot(): void;
}
