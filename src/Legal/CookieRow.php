<?php

declare(strict_types=1);

namespace App\Legal;

final readonly class CookieRow
{
    public function __construct(
        public string $name,
        public string $retention,
        public string $purpose,
    ) {
    }

    public function isDescribed(): bool
    {
        return $this->retention !== '' || $this->purpose !== '';
    }
}
