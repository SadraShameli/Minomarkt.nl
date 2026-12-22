<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Emails;

final readonly class ReviewProductLink
{
    public function __construct(
        public string $name,
        public string $url,
        public string $photoUrl,
    ) {
    }
}
