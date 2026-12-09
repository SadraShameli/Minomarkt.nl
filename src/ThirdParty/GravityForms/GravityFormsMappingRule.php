<?php

declare(strict_types=1);

namespace App\ThirdParty\GravityForms;

enum GravityFormsMappingRule: string
{
    case Auto = 'auto';
    case Skip = 'skip';
    case New = 'new';
}
