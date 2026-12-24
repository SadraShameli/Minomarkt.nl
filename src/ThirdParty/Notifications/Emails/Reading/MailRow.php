<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Emails\Reading;

final readonly class MailRow
{
    public function __construct(public string $label, public string $value)
    {
    }
}
