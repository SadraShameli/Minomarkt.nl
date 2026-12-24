<?php

declare(strict_types=1);

namespace App\Helpers;

final readonly class ContactDetail
{
    /**
     * @param non-empty-list<string> $lines
     */
    public function __construct(
        public string $label,
        public array $lines,
        public string $url = '',
    ) {
    }
}
