<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Emails;

final readonly class OrderEmailDetail
{
    public function __construct(
        public OrderEmailField $field,
        public string $value,
    ) {
    }
}
