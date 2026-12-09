<?php

declare(strict_types=1);

namespace App\Admin\Action\Chat;

use App\Admin\Action\ActionArguments;
use App\Admin\Action\AdminAction;
use App\Admin\Action\AdminActionContext;
use App\Admin\Action\AdminActionInput;
use App\Admin\Action\AdminActionKey;
use App\Admin\Action\AdminActionResult;
use App\Admin\Action\ConfirmationScope;
use App\Admin\Action\RiskLevel;
use App\Admin\Actor\AdminRole;
use App\Admin\Screen\ChatSummary;
use App\Admin\Screen\Icon;
use App\ThirdParty\Notifications\Chat\ChatCommandSyncer;

final readonly class CommandMenuSyncAction implements AdminAction
{
    /**
     * @param list<ChatCommandSyncer> $syncers
     */
    public function __construct(private array $syncers)
    {
    }

    public function key(): AdminActionKey
    {
        return AdminActionKey::CommandMenuSync;
    }

    public function riskLevel(): RiskLevel
    {
        return RiskLevel::Low;
    }

    public function requiredRole(): AdminRole
    {
        return AdminRole::Owner;
    }

    public function requiresConfirmation(): bool
    {
        return false;
    }

    public function confirmationScope(): ConfirmationScope
    {
        return ConfirmationScope::Actor;
    }

    public function requiresDeferredAcknowledgement(): bool
    {
        return false;
    }

    public function touchesPersonalData(): bool
    {
        return false;
    }

    /**
     * @param array<string, mixed> $data
     */
    public function decodeInput(array $data): CommandMenuSyncInput
    {
        return CommandMenuSyncInput::fromArray($data);
    }

    public function inputFrom(ActionArguments $arguments): CommandMenuSyncInput
    {
        return new CommandMenuSyncInput();
    }

    public function describe(AdminActionInput $input): ChatSummary
    {
        return ChatSummary::of(__('Commandomenu’s per rol opnieuw instellen op alle chatplatforms', 'minomarkt'));
    }

    public function execute(AdminActionContext $context): AdminActionResult
    {
        $platforms = [];
        foreach ($this->syncers as $syncer) {
            $syncer->sync();
            $platforms[] = $syncer->platform();
        }

        $outcome = new CommandMenuSyncOutcome($platforms);

        if ($platforms === []) {
            return AdminActionResult::failed(ChatSummary::of(Icon::Warning->label(__('Er zijn geen chatplatforms gekoppeld. Koppel eerst een chatplatform in wp-admin onder Notificaties.', 'minomarkt'))), $outcome);
        }

        return AdminActionResult::ok(
            ChatSummary::of(Icon::Bot->label(sprintf(
                _n('Commandomenu bijgewerkt op %d platform', 'Commandomenu bijgewerkt op %d platforms', count($platforms), 'minomarkt'),
                count($platforms),
            ))),
            $outcome,
        );
    }
}
