<?php

declare(strict_types=1);

namespace App\Admin\Action\Chat;

use App\Admin\Action\AdminActionInput;

final readonly class CommandMenuSyncInput implements AdminActionInput
{
    /**
     * @param array<string, mixed> $data
     */
    public static function fromArray(array $data): self
    {
        return new self();
    }

    /**
     * @return array{}
     */
    public function jsonSerialize(): array
    {
        return [];
    }
}
