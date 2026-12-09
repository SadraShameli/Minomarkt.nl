<?php

declare(strict_types=1);

namespace App\ThirdParty\Loyalty;

enum LedgerReconciliationStatus
{
    case Settled;
    case LockUnavailable;
    case Failed;
}
