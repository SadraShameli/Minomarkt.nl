<?php

declare(strict_types=1);

namespace App\Admin\Action;

use App\Admin\Actor\AdminRole;
use App\Admin\Interaction\ChatForm;
use App\Admin\Interaction\FormField;
use App\Admin\Interaction\FormFieldType;
use App\Admin\Interaction\FormSubmission;
use App\Admin\Screen\ButtonTarget;
use App\Admin\Screen\ChatSummary;
use App\Admin\Screen\ScreenRoute;

final readonly class SalesRangeAction implements AdminAction, ProvidesInputForm, RefreshesSourceScreen
{
    public function key(): AdminActionKey
    {
        return AdminActionKey::SalesRange;
    }

    public function riskLevel(): RiskLevel
    {
        return RiskLevel::ReadOnly;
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

    /** @param array<string, mixed> $data */
    public function decodeInput(array $data): SalesRangeInput
    {
        return SalesRangeInput::parse(
            is_string($data['from'] ?? null) ? $data['from'] : '',
            is_string($data['through'] ?? null) ? $data['through'] : '',
        );
    }

    public function inputFrom(ActionArguments $arguments): SalesRangeInput
    {
        [$from, $through] = array_pad(explode(' ', trim($arguments->argument), 2), 2, '');

        return SalesRangeInput::parse($from, $through);
    }

    public function inputForm(ActionArguments $arguments): ChatForm
    {
        return new ChatForm(__('Periode verkoopcijfers', 'minomarkt'), $this->key(), [
            new FormField('from', __('Vanaf welke afhaaldatum?', 'minomarkt'), FormFieldType::Date, true),
            new FormField('through', __('Tot en met welke afhaaldatum?', 'minomarkt'), FormFieldType::Date, true),
        ]);
    }

    public function inputFromForm(FormSubmission $submission): SalesRangeInput
    {
        return SalesRangeInput::parse($submission->value('from'), $submission->value('through'));
    }

    public function describe(AdminActionInput $input): ChatSummary
    {
        return ChatSummary::of(__('Verkoopcijfers voor de gekozen periode', 'minomarkt'));
    }

    public function execute(AdminActionContext $context): AdminActionResult
    {
        return AdminActionResult::ok($this->describe($context->input), $this->expect($context->input));
    }

    public function sourceScreen(AdminActionInput $input): ButtonTarget
    {
        return ButtonTarget::navigate(ScreenRoute::Stats, $this->expect($input)->argument());
    }

    private function expect(AdminActionInput $input): SalesRangeInput
    {
        return $input instanceof SalesRangeInput ? $input : throw InvalidAdminActionInput::forField($this->key(), 'input');
    }
}
