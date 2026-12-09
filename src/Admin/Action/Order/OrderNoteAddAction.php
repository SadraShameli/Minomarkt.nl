<?php

declare(strict_types=1);

namespace App\Admin\Action\Order;

use App\Admin\Action\ActionArguments;
use App\Admin\Action\AdminAction;
use App\Admin\Action\AdminActionContext;
use App\Admin\Action\AdminActionInput;
use App\Admin\Action\AdminActionKey;
use App\Admin\Action\AdminActionResult;
use App\Admin\Action\ConfirmationScope;
use App\Admin\Action\InvalidAdminActionInput;
use App\Admin\Action\ProvidesInputForm;
use App\Admin\Action\RefreshesSourceScreen;
use App\Admin\Action\RiskLevel;
use App\Admin\Actor\AdminRole;
use App\Admin\Interaction\ChatForm;
use App\Admin\Interaction\FormField;
use App\Admin\Interaction\FormFieldType;
use App\Admin\Interaction\FormSubmission;
use App\Admin\Screen\ButtonTarget;
use App\Admin\Screen\ChatSummary;
use App\Admin\Screen\Icon;
use App\Admin\Screen\ScreenRoute;
use App\Order\Order;

final readonly class OrderNoteAddAction implements AdminAction, ProvidesInputForm, RefreshesSourceScreen
{
    public const ORDER_PARAMETER = 'nummer';

    public const TEXT_PARAMETER = 'tekst';

    public function key(): AdminActionKey
    {
        return AdminActionKey::OrderNoteAdd;
    }

    public function riskLevel(): RiskLevel
    {
        return RiskLevel::Low;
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
        return true;
    }

    /**
     * @param array<string, mixed> $data
     */
    public function decodeInput(array $data): OrderNoteAddInput
    {
        return OrderNoteAddInput::fromArray($data);
    }

    public function inputFrom(ActionArguments $arguments): OrderNoteAddInput
    {
        $orderId = $arguments->parameter(self::ORDER_PARAMETER);

        return $orderId !== ''
            ? OrderNoteAddInput::parse($orderId, $arguments->parameter(self::TEXT_PARAMETER))
            : OrderNoteAddInput::fromArgument($arguments->argument);
    }

    public function describe(AdminActionInput $input): ChatSummary
    {
        return ChatSummary::of(sprintf(__('Notitie bij #%d', 'minomarkt'), $this->expect($input)->orderId));
    }

    public function inputForm(ActionArguments $arguments): ?ChatForm
    {
        $number = ltrim(trim($arguments->argument), '#');
        if (!ctype_digit($number) || (int) $number <= 0 || $arguments->parameter(self::TEXT_PARAMETER) !== '') {
            return null;
        }

        return new ChatForm(__('Interne bestelnotitie', 'minomarkt'), $this->key(), [
            new FormField(self::TEXT_PARAMETER, __('Wat wil je het team meegeven?', 'minomarkt'), FormFieldType::Text, required: true, maxLength: OrderNoteAddInput::MAX_TEXT_LENGTH, placeholder: __('Bijvoorbeeld: klant belt zelf terug.', 'minomarkt')),
        ], $number);
    }

    public function inputFromForm(FormSubmission $submission): OrderNoteAddInput
    {
        return OrderNoteAddInput::parse($submission->context, $submission->value(self::TEXT_PARAMETER));
    }

    public function sourceScreen(AdminActionInput $input): ButtonTarget
    {
        return ButtonTarget::navigate(ScreenRoute::Notes, (string) $this->expect($input)->orderId);
    }

    public function execute(AdminActionContext $context): AdminActionResult
    {
        $input = $this->expect($context->input);
        $order = Order::find($input->orderId);

        if ($order === null) {
            return AdminActionResult::failed(
                ChatSummary::of(Icon::Warning->label(sprintf(__('Bestelling #%d niet gevonden', 'minomarkt'), $input->orderId))),
                new OrderNoteAddOutcome($input->orderId, 0),
            );
        }

        $actor = $context->actor;
        $noteId = $order->wc()->add_order_note(sprintf('%1$s (@%2$s): %3$s', $actor->via(), $actor->displayName, $input->text));
        if ($noteId <= 0) {
            return AdminActionResult::failed(ChatSummary::of(__('De notitie kon niet worden opgeslagen.', 'minomarkt')), new OrderNoteAddOutcome($order->id(), 0));
        }
        $order->markStaffNote();

        return AdminActionResult::ok(
            ChatSummary::of(Icon::Notes->label(sprintf(__('Je notitie staat nu bij bestelling #%1$s. Bekijk de notities met /notities %2$d.', 'minomarkt'), $order->number(), $order->id()))),
            new OrderNoteAddOutcome($order->id(), mb_strlen($input->text)),
        );
    }

    private function expect(AdminActionInput $input): OrderNoteAddInput
    {
        return $input instanceof OrderNoteAddInput
            ? $input
            : throw InvalidAdminActionInput::forField($this->key(), 'input');
    }
}
