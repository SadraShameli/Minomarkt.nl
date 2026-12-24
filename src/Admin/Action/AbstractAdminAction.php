<?php

declare(strict_types=1);

namespace App\Admin\Action;

use App\Admin\Actor\AdminRole;

abstract readonly class AbstractAdminAction implements AdminAction
{
    abstract protected function policy(): ActionPolicy;

    final public function key(): AdminActionKey
    {
        return $this->policy()->key;
    }

    final public function riskLevel(): RiskLevel
    {
        return $this->policy()->risk;
    }

    final public function requiredRole(): AdminRole
    {
        return $this->policy()->role;
    }

    final public function requiresConfirmation(): bool
    {
        return $this->policy()->needsConfirmation;
    }

    final public function confirmationScope(): ConfirmationScope
    {
        return $this->policy()->scope;
    }

    final public function requiresDeferredAcknowledgement(): bool
    {
        return false;
    }

    final public function touchesPersonalData(): bool
    {
        return $this->policy()->touchesPersonalData;
    }

    /**
     * @template TInput of AdminActionInput
     * @param class-string<TInput> $type
     * @return TInput
     */
    final protected function inputOf(string $type, AdminActionInput $input): AdminActionInput
    {
        return $input instanceof $type ? $input : throw InvalidAdminActionInput::forField($this->key(), 'input');
    }
}
