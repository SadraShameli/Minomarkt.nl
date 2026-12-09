<?php

declare(strict_types=1);

namespace App\Admin\Interaction;

enum InteractionKind
{
    case Command;

    case ButtonTap;

    case Select;

    case FormSubmit;

    case Ping;
}
