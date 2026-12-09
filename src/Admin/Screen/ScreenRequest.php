<?php

declare(strict_types=1);

namespace App\Admin\Screen;

use App\Admin\Actor\ActorIdentity;
use App\Admin\Interaction\ChatConversation;

final readonly class ScreenRequest
{
    public function __construct(
        public ActorIdentity $actor,
        public ?ChatConversation $conversation,
        public ScreenRoute $route,
        public string $argument,
        public int $page,
    ) {
    }
}
