<?php

declare(strict_types=1);

namespace App\ThirdParty\Printing;

final readonly class ReceiptField
{
    public function __construct(public string $label, public string $value)
    {
    }
}
