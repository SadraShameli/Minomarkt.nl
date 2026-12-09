<?php

declare(strict_types=1);

namespace App\ThirdParty\Printing;

final readonly class ReceiptMeta
{
    public function __construct(public string $key, public string $value)
    {
    }
}
