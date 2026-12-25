<?php

declare(strict_types=1);

namespace App\Deployment\ContentUpgrade\Texts;

enum TermSeoField: string
{
    case Title = 'wds_title';
    case Description = 'wds_desc';
}
