<?php

declare(strict_types=1);

namespace App\Admin\Screen;

enum ButtonKind
{
    case Action;

    case Navigate;

    case Url;

    case CopyText;

    case Disabled;
}
