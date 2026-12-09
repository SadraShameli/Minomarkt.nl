<?php

declare(strict_types=1);

namespace App\Helpers;

use RuntimeException;

final class InvalidWordPressAuthentication extends RuntimeException
{
    public function __construct(WordPressAuthentication $authentication)
    {
        parent::__construct('Missing, short or duplicated WordPress authentication value: ' . $authentication->value);
    }
}
