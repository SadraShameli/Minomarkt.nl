<?php

declare(strict_types=1);

namespace App\Admin\Action;

use App\Admin\Actor\ActorIdentity;

final readonly class AdminActionContext
{
    public function __construct(
        public ActorIdentity $actor,
        public AdminActionInput $input,
    ) {
    }
}
