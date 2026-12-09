<?php

declare(strict_types=1);

namespace App\Admin\Action\Availability;

use App\Admin\Action\ActionArguments;
use App\Admin\Action\AdminAction;
use App\Admin\Action\AdminActionContext;
use App\Admin\Action\AdminActionInput;
use App\Admin\Action\AdminActionKey;
use App\Admin\Action\AdminActionResult;
use App\Admin\Action\ConfirmationScope;
use App\Admin\Action\InvalidAdminActionInput;
use App\Admin\Action\LoggedToStaffChat;
use App\Admin\Action\RefreshesSourceScreen;
use App\Admin\Action\RiskLevel;
use App\Admin\Actor\AdminRole;
use App\Admin\Screen\ButtonTarget;
use App\Admin\Screen\ChatSummary;
use App\Admin\Screen\Icon;
use App\Admin\Screen\ScreenRoute;
use App\Product\Availability\AvailabilityCatalog;
use App\Product\Availability\AvailabilityOutcome;
use App\Product\Availability\AvailabilitySwitch;

final readonly class AvailabilityToggleAction implements AdminAction, RefreshesSourceScreen, LoggedToStaffChat
{
    public function __construct(
        private AvailabilityCatalog $catalog,
        private AvailabilitySwitch $switch,
    ) {
    }

    public function key(): AdminActionKey
    {
        return AdminActionKey::AvailabilityToggle;
    }

    public function riskLevel(): RiskLevel
    {
        return RiskLevel::Medium;
    }

    public function requiredRole(): AdminRole
    {
        return AdminRole::Staff;
    }

    public function requiresConfirmation(): bool
    {
        return false;
    }

    public function confirmationScope(): ConfirmationScope
    {
        return ConfirmationScope::Subject;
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
    public function decodeInput(array $data): AvailabilityToggleInput
    {
        return AvailabilityToggleInput::fromArray($data);
    }

    public function inputFrom(ActionArguments $arguments): AvailabilityToggleInput
    {
        return AvailabilityToggleInput::fromArgument($arguments->argument);
    }

    public function describe(AdminActionInput $input): ChatSummary
    {
        $input = $this->expect($input);
        $label = $this->catalog->findByKey($input->targetKey)->label ?? $input->targetKey;

        return ChatSummary::of(sprintf(
            match (true) {
                $input->untilTomorrow => __('%s tot morgen uitzetten op de website', 'minomarkt'),
                $input->available => __('%s aanzetten op de website', 'minomarkt'),
                default => __('%s uitzetten op de website', 'minomarkt'),
            },
            $label,
        ));
    }

    public function execute(AdminActionContext $context): AdminActionResult
    {
        $input = $this->expect($context->input);
        $target = $this->catalog->findByKey($input->targetKey);

        if ($target === null || AvailabilityToggleInput::fingerprint($target) !== $input->version) {
            return AdminActionResult::failed(
                ChatSummary::of(Icon::Warning->label(AvailabilityOutcome::Stale->message())),
                new AvailabilityToggleOutcome($input->targetKey, $target->label ?? '', $input->available, AvailabilityOutcome::Stale, $input->untilTomorrow),
            );
        }

        $result = $this->switch->set($target, $input->available, sprintf(
            '%s %s (%s)',
            $context->actor->via(),
            $context->actor->displayName,
            $context->actor->externalId,
        ), $input->untilTomorrow);
        $outcome = new AvailabilityToggleOutcome($target->key(), $target->label, $input->available, $result, $input->untilTomorrow);

        return match ($result) {
            AvailabilityOutcome::Changed, AvailabilityOutcome::Unchanged => AdminActionResult::ok($this->stateSummary($outcome), $outcome),
            default => AdminActionResult::failed(
                ChatSummary::of(Icon::Warning->label(sprintf('%s: %s', $target->label, $result->message()))),
                $outcome,
            ),
        };
    }

    public function sourceScreen(AdminActionInput $input): ButtonTarget
    {
        $input = $this->expect($input);

        return ButtonTarget::navigate(ScreenRoute::Stock, $input->view->pinning($input->targetKey)->argument(), $input->page);
    }

    public function staffLogLine(AdminActionResult $result): ?ChatSummary
    {
        return $result->outcome instanceof AvailabilityToggleOutcome && $result->outcome->changed() ? $result->summary : null;
    }

    private function stateSummary(AvailabilityToggleOutcome $outcome): ChatSummary
    {
        $icon = $outcome->available ? Icon::On : Icon::Off;
        $text = match (true) {
            !$outcome->changed() && $outcome->available => __('‘%s’ was al beschikbaar op de website.', 'minomarkt'),
            !$outcome->changed() => __('‘%s’ stond al uit op de website. De instellingen zijn ongewijzigd.', 'minomarkt'),
            $outcome->untilTomorrow => __('‘%s’ staat tot morgen uit op de website.', 'minomarkt'),
            $outcome->available => __('‘%s’ is weer beschikbaar op de website.', 'minomarkt'),
            default => __('‘%s’ staat nu uit op de website.', 'minomarkt'),
        };

        return ChatSummary::of($icon->label(sprintf($text, $outcome->label)));
    }

    private function expect(AdminActionInput $input): AvailabilityToggleInput
    {
        return $input instanceof AvailabilityToggleInput
            ? $input
            : throw InvalidAdminActionInput::forField($this->key(), 'input');
    }
}
