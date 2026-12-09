<?php

declare(strict_types=1);

namespace App\Admin\Action;

final class AdminActionRegistry
{
    /** @var array<string, AdminAction> */
    private array $actions = [];

    public function register(AdminAction $action): self
    {
        $this->actions[$action->key()->value] = $action;

        return $this;
    }

    public function get(AdminActionKey $key): ?AdminAction
    {
        return $this->actions[$key->value] ?? null;
    }

    /**
     * @return list<AdminAction>
     */
    public function all(): array
    {
        return array_values($this->actions);
    }
}
