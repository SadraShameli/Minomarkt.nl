<?php

declare(strict_types=1);

namespace App\ThirdParty\GravityForms;

enum GravityFormsSyncResultType: string
{
    case Success = 'success';
    case Warning = 'warning';
    case Error = 'error';
}
