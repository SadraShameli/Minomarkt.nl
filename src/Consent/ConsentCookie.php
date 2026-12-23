<?php

declare(strict_types=1);

namespace App\Consent;

final readonly class ConsentCookie
{
    public function __construct(
        public string $name,
        public string $retention,
        public string $purpose,
    ) {
    }
}
