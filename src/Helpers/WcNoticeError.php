<?php

declare(strict_types=1);

namespace App\Helpers;

final readonly class WcNoticeError
{
    public function __construct(
        public string $message,
        public string $field = '',
    ) {
    }
}
