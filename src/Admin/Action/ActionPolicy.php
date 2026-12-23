<?php

declare(strict_types=1);

namespace App\Admin\Action;

use App\Admin\Actor\AdminRole;

final readonly class ActionPolicy
{
    public function __construct(
        public AdminActionKey $key,
        public RiskLevel $risk,
        public AdminRole $role,
        public ConfirmationScope $scope,
        public bool $needsConfirmation,
        public bool $touchesPersonalData,
    ) {
    }
}
