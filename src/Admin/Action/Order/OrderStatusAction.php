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
use App\Admin\Action\RefreshesSourceScreen;
use App\Admin\Action\RiskLevel;
use App\Admin\Actor\AdminRole;
use App\Admin\Screen\ButtonTarget;
use App\Admin\Screen\ChatSummary;
use App\Admin\Screen\Icon;
use App\Admin\Screen\ScreenRoute;
use App\Order\Order;
use App\Order\OrderHook;
use App\Order\OrderTransition;

final readonly class OrderStatusAction implements AdminAction, RefreshesSourceScreen
{
    public function key(): AdminActionKey
    {
        return AdminActionKey::OrderStatusTransition;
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
    public function decodeInput(array $data): OrderStatusInput
    {
        return OrderStatusInput::fromArray($data);
    }

    public function inputFrom(ActionArguments $arguments): OrderStatusInput
    {
        return OrderStatusInput::fromArgument($arguments->argument);
    }

    public function describe(AdminActionInput $input): ChatSummary
    {
        $input = $this->expect($input);

        return ChatSummary::of(sprintf(
            __('Bestelling #%1$d krijgt de status ‘%2$s’', 'minomarkt'),
            $input->orderId,
            wc_get_order_status_name($input->transition->targetStatus()->value),
        ));
    }

    public function execute(AdminActionContext $context): AdminActionResult
    {
        $input = $this->expect($context->input);
        $order = Order::find($input->orderId);

        if ($order === null) {
            return AdminActionResult::failed(
                ChatSummary::of(sprintf(__('Bestelling #%d niet gevonden', 'minomarkt'), $input->orderId)),
                new OrderStatusOutcome($input->orderId, null, null),
            );
        }

        $from = $order->orderStatus();
        if ($order->needsOptionStockReview()) {
            return AdminActionResult::failed(
                ChatSummary::of(__('De status is niet gewijzigd. Controleer eerst of de gekozen opties op voorraad zijn.', 'minomarkt')),
                new OrderStatusOutcome($order->id(), $from, null),
            );
        }
        if (!$input->transition->isAllowedFrom($from)) {
            do_action(OrderHook::CARD_STALE->value, $order->id());

            return AdminActionResult::failed(
                ChatSummary::of(sprintf(__('Deze wijziging past niet meer bij de huidige status ‘%s’. Open de bestelling opnieuw.', 'minomarkt'), $order->statusLabel())),
                new OrderStatusOutcome($order->id(), $from, null),
            );
        }

        $slotEnd = $order->slotEnd();
        if ($input->transition === OrderTransition::NoShow && $slotEnd !== null && $slotEnd > new \DateTimeImmutable('now', wp_timezone())) {
            return AdminActionResult::failed(
                ChatSummary::of(sprintf(__('Je kunt de bestelling pas na %s als niet opgehaald markeren.', 'minomarkt'), wp_date('H:i', $slotEnd->getTimestamp()))),
                new OrderStatusOutcome($order->id(), $from, null),
            );
        }

        $target = $input->transition->targetStatus();
        $saved = $order->wc()->update_status($target->value, sprintf(
            __('Statuswijziging via %1$s door %2$s.', 'minomarkt'),
            $context->actor->via(),
            $context->actor->displayName,
        ));

        if (!$saved) {
            return AdminActionResult::failed(
                ChatSummary::of(__('De status kon niet worden opgeslagen. Vernieuw de bestelling en controleer de huidige status.', 'minomarkt')),
                new OrderStatusOutcome($order->id(), $from, null),
            );
        }

        return AdminActionResult::ok(
            ChatSummary::of(Icon::forStatus($target)->label(sprintf(
                __('Bestelling #%1$s staat nu op ‘%2$s’.', 'minomarkt'),
                $order->number(),
                wc_get_order_status_name($target->value),
            ))),
            new OrderStatusOutcome($order->id(), $from, $target),
        );
    }

    public function sourceScreen(AdminActionInput $input): ButtonTarget
    {
        $input = $this->expect($input);

        return ButtonTarget::navigate(ScreenRoute::OrderCard, $input->context?->argument() ?? (string) $input->orderId);
    }

    private function expect(AdminActionInput $input): OrderStatusInput
    {
        return $input instanceof OrderStatusInput
            ? $input
            : throw InvalidAdminActionInput::forField($this->key(), 'input');
    }
}
