<?php

declare(strict_types=1);

namespace App\Admin\Action;

use App\Admin\Actor\AdminRole;
use App\Admin\Screen\ChatSummary;

interface AdminAction
{
    public function key(): AdminActionKey;

    public function riskLevel(): RiskLevel;

    public function requiredRole(): AdminRole;

    public function requiresConfirmation(): bool;

    public function confirmationScope(): ConfirmationScope;

    public function requiresDeferredAcknowledgement(): bool;

    public function touchesPersonalData(): bool;

    /**
     * @param array<string, mixed> $data
     */
    public function decodeInput(array $data): AdminActionInput;

    public function inputFrom(ActionArguments $arguments): AdminActionInput;

    public function describe(AdminActionInput $input): ChatSummary;

    public function execute(AdminActionContext $context): AdminActionResult;
}
