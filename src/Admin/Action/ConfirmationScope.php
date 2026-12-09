<?php

declare(strict_types=1);

namespace App\Admin\Action;

enum ConfirmationScope
{
    case Actor;

    case Subject;
}
