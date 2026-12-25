<?php

declare(strict_types=1);

namespace App\Deployment\ContentUpgrade\Texts;

enum TextMatch
{
    case Whole;
    case Part;
}
