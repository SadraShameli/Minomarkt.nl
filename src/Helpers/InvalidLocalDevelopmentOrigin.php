<?php

declare(strict_types=1);

namespace App\Helpers;

final class InvalidLocalDevelopmentOrigin extends \RuntimeException
{
    public function __construct()
    {
        parent::__construct('The local authentication origin must be HTTP localhost with an explicit port and no path or credentials.');
    }
}
