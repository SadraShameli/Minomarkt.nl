<?php

declare(strict_types=1);

namespace App\Cli;

use App\Admin\Actor\ActorIdentity;
use App\Admin\Screen\ChatScreen;

final readonly class ScreenViewer
{
    public function __construct(
        public ChatScreen $screen,
        public ActorIdentity $actor,
    ) {
    }
}
