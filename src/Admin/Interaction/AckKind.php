<?php

declare(strict_types=1);

namespace App\Admin\Interaction;

enum AckKind
{
    case Silent;

    case Toast;

    case Alert;

    case UpdateSource;

    case ReplyPrivately;

    case Download;

    case OpenForm;

    case Dismiss;
}
