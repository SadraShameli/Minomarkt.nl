<?php

declare(strict_types=1);

namespace App\Admin\Action;

use App\Admin\Actor\ActorIdentity;
use App\Admin\Actor\AdminRole;

final readonly class PermissionGate
{
    public function can(AdminAction $action, ActorIdentity $actor): bool
    {
        return $this->allows($actor, $action->requiredRole());
    }

    public function allows(ActorIdentity $actor, AdminRole $minimum): bool
    {
        if ($actor->role === null) {
            return false;
        }

        return $actor->role->atLeast($minimum);
    }
}
