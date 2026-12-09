<?php

declare(strict_types=1);

namespace App\ThirdParty\Printing\Jobs;

enum PrintJobIdentity: string
{
    case Job = 'job_id';
    case Request = 'request_id';
}
