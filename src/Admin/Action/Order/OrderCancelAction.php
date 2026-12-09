<?php

declare(strict_types=1);

namespace App\Admin\Action\Order;

use App\Admin\Action\ActionArguments;
use App\Admin\Action\AdminAction;
use App\Admin\Action\AdminActionContext;
use App\Admin\Action\AdminActionInput;
use App\Admin\Action\AdminActionKey;
use App\Admin\Action\AdminActionResult;
use App\Admin\Action\ConfirmationClaim;
use App\Admin\Action\ConfirmationScope;
use App\Admin\Action\ConfirmationScreenProvider;
use App\Admin\Action\InvalidAdminActionInput;
use App\Admin\Action\RiskLevel;
use App\Admin\Actor\AdminRole;
use App\Admin\Screen\Button;
use App\Admin\Screen\ButtonRow;
use App\Admin\Screen\ChatSummary;
use App\Admin\Screen\Icon;
use App\Admin\Screen\OrderCancelConfirmScreen;
use App\Admin\Screen\Screen;
use App\Admin\Screen\ScreenLine;
use App\Admin\Screen\ScreenRoute;
use App\Admin\Screen\ScreenSection;
use App\Admin\Screen\Visibility;
use App\Order\Order;
use App\Order\OrderHook;
use App\Order\OrderStatus;
use App\Order\OrderTransition;
use App\ThirdParty\Checkout\CancellationRefund;
use App\ThirdParty\Checkout\RefundPreview;

final readonly class OrderCancelAction implements AdminAction, ConfirmationScreenProvider
{
    public function __construct(private OrderCancelConfirmScreen $confirmation = new OrderCancelConfirmScreen())
    {
    }

    public function key(): AdminActionKey
    {
        return AdminActionKey::OrderCancel;
    }

    public function riskLevel(): RiskLevel
    {
        return RiskLevel::High;
    }

    public function requiredRole(): AdminRole
    {
        return AdminRole::Staff;
    }

    public function requiresConfirmation(): bool
    {
        return true;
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
    public function decodeInput(array $data): OrderCancelInput
    {
        return OrderCancelInput::fromArray($data);
    }

    public function inputFrom(ActionArguments $arguments): OrderCancelInput
    {
        return OrderCancelInput::fromArgument($arguments->argument);
    }

    public function describe(AdminActionInput $input): ChatSummary
    {
        return ChatSummary::of(sprintf(__('Bestelling #%d annuleren', 'minomarkt'), $this->expect($input)->orderId));
    }

    public function confirmationScreen(ConfirmationClaim $claim, string $token): Screen
    {
        $order = Order::find($this->expect($claim->input)->orderId);

        if ($order === null || !OrderTransition::Cancel->isAllowedFrom($order->orderStatus())) {
            return new Screen(
                route: ScreenRoute::Confirm,
                title: '',
                sections: [new ScreenSection(null, [ScreenLine::text(
                    $order !== null
                        ? sprintf(__('Deze bestelling kan niet meer worden geannuleerd. De huidige status is ‘%s’.', 'minomarkt'), $order->statusLabel())
                        : __('Bestelling niet gevonden.', 'minomarkt'),
                    Icon::Warning,
                )])],
                rows: [new ButtonRow([Button::cancel(__('Sluiten', 'minomarkt'), $token)])],
                visibility: Visibility::InvokerOnly,
            );
        }

        return $this->confirmation->build($order, RefundPreview::for($order->wc()), $claim, $token);
    }

    public function execute(AdminActionContext $context): AdminActionResult
    {
        $input = $this->expect($context->input);
        $order = Order::find($input->orderId);

        if ($order === null) {
            return AdminActionResult::failed(
                ChatSummary::of(sprintf(__('Bestelling #%d niet gevonden', 'minomarkt'), $input->orderId)),
                new OrderCancelOutcome($input->orderId, false, false, '', ''),
            );
        }

        if (!OrderTransition::Cancel->isAllowedFrom($order->orderStatus())) {
            do_action(OrderHook::CARD_STALE->value, $order->id());

            return AdminActionResult::failed(
                ChatSummary::of(sprintf(__('Deze bestelling kan niet meer worden geannuleerd. De huidige status is ‘%s’.', 'minomarkt'), $order->statusLabel())),
                new OrderCancelOutcome($order->id(), false, false, '', ''),
            );
        }

        $preview = RefundPreview::for($order->wc());
        $refundedBefore = CancellationRefund::wasAutoRefunded($order->wc());

        $saved = $order->wc()->update_status(OrderStatus::CANCELLED->value, sprintf(
            __('Geannuleerd via %1$s door %2$s.', 'minomarkt'),
            $context->actor->via(),
            $context->actor->displayName,
        ));

        if (!$saved) {
            return AdminActionResult::failed(
                ChatSummary::of(__('Annulering kon niet worden bevestigd. Controleer de huidige status en eventuele terugbetaling in wp-admin.', 'minomarkt')),
                new OrderCancelOutcome($order->id(), false, false, '', $preview->methodLabel()),
            );
        }

        $fresh = wc_get_order($order->id());
        $refunded = !$refundedBefore && $fresh instanceof \WC_Order && CancellationRefund::wasAutoRefunded($fresh);
        $outcome = new OrderCancelOutcome($order->id(), true, $refunded, $preview->isRefundable() ? $preview->amountLabel() : '', $preview->methodLabel());
        $cancelled = Icon::Cancelled->label(sprintf(__('Bestelling #%s is geannuleerd.', 'minomarkt'), $order->number()));

        if (!$preview->isRefundable()) {
            return AdminActionResult::ok(ChatSummary::of(sprintf(__('%s Er is geen bedrag terugbetaald.', 'minomarkt'), $cancelled)), $outcome);
        }

        if ($refunded) {
            return AdminActionResult::ok(
                ChatSummary::of(sprintf(__('%1$s De klant krijgt %2$s terug via %3$s.', 'minomarkt'), $cancelled, $preview->amountLabel(), $preview->methodLabel())),
                $outcome,
            );
        }

        return AdminActionResult::failed(
            ChatSummary::of(Icon::Warning->label(sprintf(
                __('#%1$s geannuleerd, maar terugbetalen van %2$s via %3$s is mislukt. Controleer de bestelling in wp-admin.', 'minomarkt'),
                $order->number(),
                $preview->amountLabel(),
                $preview->methodLabel(),
            ))),
            $outcome,
        );
    }

    private function expect(AdminActionInput $input): OrderCancelInput
    {
        return $input instanceof OrderCancelInput
            ? $input
            : throw InvalidAdminActionInput::forField($this->key(), 'input');
    }
}
