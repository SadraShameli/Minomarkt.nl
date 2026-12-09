<?php

declare(strict_types=1);

namespace App\Admin\Screen;

enum TextEmphasis
{
    case Plain;

    case Bold;

    case Italic;

    case Code;
}
