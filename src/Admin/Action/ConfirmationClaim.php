<?php

declare(strict_types=1);

namespace App\Admin\Action;

use App\Admin\Actor\ActorIdentity;

final readonly class ConfirmationClaim
{
    public function __construct(
        public AdminActionKey $action,
        public ActorIdentity $issuedBy,
        public AdminActionInput $input,
        public \DateTimeImmutable $issuedAt,
        public \DateTimeImmutable $expiresAt,
    ) {
    }
}
