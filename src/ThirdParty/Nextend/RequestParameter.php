<?php

declare(strict_types=1);

namespace App\ThirdParty\Nextend;

enum RequestParameter: string
{
    case Action = 'action';
    case Redirect = 'redirect';
    case State = 'state';
    case Code = 'code';
    case Error = 'error';
    case ErrorDescription = 'error_description';
    case Notice = 'nsl-notice';
}
