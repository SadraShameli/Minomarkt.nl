<?php

declare(strict_types=1);

namespace App\Forms;

enum FormOutcomeStatus: string
{
    case Sent = 'sent';
    case Rejected = 'rejected';
}
