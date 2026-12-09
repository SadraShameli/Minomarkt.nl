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
use App\ThirdParty\Notifications\Chat\ChatWebhookRegistrar;

final readonly class WebhookResyncAction implements AdminAction
{
    /**
     * @param list<ChatWebhookRegistrar> $registrars
     */
    public function __construct(private array $registrars)
    {
    }

    public function key(): AdminActionKey
    {
        return AdminActionKey::WebhookResync;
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
    public function decodeInput(array $data): WebhookResyncInput
    {
        return WebhookResyncInput::fromArray($data);
    }

    public function inputFrom(ActionArguments $arguments): WebhookResyncInput
    {
        return new WebhookResyncInput();
    }

    public function describe(AdminActionInput $input): ChatSummary
    {
        return ChatSummary::of(__('Webhooks, commandomenu’s en forumtopics opnieuw instellen', 'minomarkt'));
    }

    public function execute(AdminActionContext $context): AdminActionResult
    {
        $endpoints = [];
        foreach ($this->registrars as $registrar) {
            array_push($endpoints, ...$registrar->sync());
        }

        $outcome = new WebhookResyncOutcome($endpoints);
        $complete = $endpoints !== [] && $outcome->registered() === count($endpoints);
        $summary = ChatSummary::of(Icon::Bot->label(sprintf(
            __('De botverbinding is vernieuwd voor %1$d van de %2$d chatkanalen.', 'minomarkt'),
            $outcome->registered(),
            count($endpoints),
        ) . ($complete ? '' : ' ' . __('Controleer de kanaalinstellingen in wp-admin onder Notificaties.', 'minomarkt'))));

        return $complete
            ? AdminActionResult::ok($summary, $outcome)
            : AdminActionResult::failed($summary, $outcome);
    }
}
