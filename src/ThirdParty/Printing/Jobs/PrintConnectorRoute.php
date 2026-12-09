<?php

declare(strict_types=1);

namespace App\ThirdParty\Printing\Jobs;

enum PrintConnectorRoute: string
{
    case Claim = 'claim';
    case Heartbeat = 'heartbeat';
    case Begin = 'begin';
    case Result = 'result';
}
