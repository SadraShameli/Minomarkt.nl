<?php

declare(strict_types=1);

namespace App\ThirdParty\Printing\Jobs;

use App\ThirdParty\Printing\ReceiptData;
use App\ThirdParty\Printing\ReceiptLayout;

final readonly class ClaimedReceipt
{
    public function __construct(
        public string $id,
        public int $attempt,
        public ReceiptLayout $layout,
        #[\SensitiveParameter] public string $leaseToken,
        public int $leaseUntil,
        public string $receiptHash,
        public string $html,
        public string $cssUrl,
        public ReceiptData $data,
    ) {
    }
}
