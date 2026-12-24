<?php

declare(strict_types=1);

namespace App\Core\Feedback;

enum FormReplyStatus: string
{
    case Sent = 'sent';
    case Rejected = 'rejected';
    case Expired = 'expired';
    case Elsewhere = 'elsewhere';
}
