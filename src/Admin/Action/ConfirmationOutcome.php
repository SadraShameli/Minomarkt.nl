<?php

declare(strict_types=1);

namespace App\Admin\Action;

enum ConfirmationOutcome
{
    case NotFound;

    case Expired;

    case ActorMismatch;

    case Consumed;
}
