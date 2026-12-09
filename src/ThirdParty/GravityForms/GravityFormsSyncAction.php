<?php

declare(strict_types=1);

namespace App\ThirdParty\GravityForms;

enum GravityFormsSyncAction: string
{
    case Import = 'import';
    case Sync = 'sync';
}
