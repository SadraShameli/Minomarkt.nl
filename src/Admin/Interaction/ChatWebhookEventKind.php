<?php

declare(strict_types=1);

namespace App\Admin\Interaction;

enum ChatWebhookEventKind
{
    case Interaction;

    case SystemNotice;

    case Ignore;
}
