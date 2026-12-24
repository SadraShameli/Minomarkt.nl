<?php

declare(strict_types=1);

namespace App\ThirdParty\Account;

use App\Listing\RequestedParameter;

enum AccountListParameter: string
{
    use RequestedParameter;

    case Search = 'zoek';
    case Choice = 'soort';
    case Page = 'pagina';
}
