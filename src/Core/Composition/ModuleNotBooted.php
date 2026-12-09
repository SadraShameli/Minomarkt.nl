<?php

declare(strict_types=1);

namespace App\Core\Composition;

final class ModuleNotBooted extends \LogicException
{
    public function __construct()
    {
        parent::__construct('The admin module must boot before its runtime is used.');
    }
}
