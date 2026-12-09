<?php

declare(strict_types=1);

namespace App\ThirdParty\Printing\Jobs;

use App\ThirdParty\Printing\ReceiptLayout;

final readonly class PrintStation
{
    public function __construct(
        public string $id,
        public string $name,
        public ReceiptLayout $layout,
        public int $lastSeen,
        public bool $enabled,
        public string $message,
    ) {
    }
}
