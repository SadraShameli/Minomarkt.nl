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
use App\Admin\Screen\ChatSummary;
use App\Admin\Screen\Icon;
use App\Admin\Screen\PickupAllConfirmScreen;
use App\Admin\Screen\Screen;
use App\Order\Order;
use App\Order\OrderMeta;
use App\Order\OrderQuery;
use App\Order\OrderStatus;
use App\Order\OrderTransition;

final readonly class PickupAllAction implements AdminAction, ConfirmationScreenProvider
{
    public function __construct(private PickupAllConfirmScreen $confirmation = new PickupAllConfirmScreen())
    {
    }

    public function key(): AdminActionKey
    {
        return AdminActionKey::PickupAllConfirm;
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
        return true;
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
    public function decodeInput(array $data): PickupAllInput
    {
        return PickupAllInput::fromArray($data);
    }

    public function inputFrom(ActionArguments $arguments): PickupAllInput
    {
        $today = (new \DateTimeImmutable('now', wp_timezone()))->setTime(0, 0);

        $requested = PickupAllInput::fromArgument($arguments->argument);
        $ready = array_map(static fn (\WC_Order $order): int => (int) $order->get_id(), OrderQuery::readyForCollectionToday($today));

        return new PickupAllInput(array_values(array_intersect($requested->orderIds, $ready)));
    }

    public function describe(AdminActionInput $input): ChatSummary
    {
        $count = count($this->expect($input)->orderIds);

        return ChatSummary::of(sprintf(_n('%d bestelling als opgehaald markeren', '%d bestellingen als opgehaald markeren', $count, 'minomarkt'), $count));
    }

    public function confirmationScreen(ConfirmationClaim $claim, string $token): Screen
    {
        $orders = [];
        foreach ($this->expect($claim->input)->orderIds as $orderId) {
            $order = Order::find($orderId);
            if ($order !== null) {
                $orders[] = $order;
            }
        }

        return $this->confirmation->build($orders, $claim, $token);
    }

    public function execute(AdminActionContext $context): AdminActionResult
    {
        $orderIds = $this->expect($context->input)->orderIds;
        $note = sprintf(__('Bulk opgehaald via %1$s door %2$s.', 'minomarkt'), $context->actor->via(), $context->actor->displayName);
        $today = new \DateTimeImmutable('today', wp_timezone());
        $ready = array_flip(array_map(static fn (\WC_Order $order): int => (int) $order->get_id(), OrderQuery::readyForCollectionToday($today)));
        $updated = 0;
        $skipped = [];

        foreach ($orderIds as $orderId) {
            $order = Order::find($orderId);
            if ($order === null) {
                $skipped[] = new PickupAllSkip($orderId, (string) $orderId, __('niet gevonden', 'minomarkt'));
                continue;
            }

            $status = $order->orderStatus();
            if ($status !== OrderStatus::READY_PICKUP || !OrderTransition::Pickup->isAllowedFrom($status)) {
                $skipped[] = new PickupAllSkip($order->id(), $order->number(), sprintf(__('al %s', 'minomarkt'), $order->statusLabel()));
                continue;
            }

            if (!isset($ready[$orderId]) || $order->needsOptionStockReview()) {
                $skipped[] = new PickupAllSkip($orderId, $order->number(), __('controleer afhaaltijd of optievoorraad', 'minomarkt'));
                continue;
            }

            $order->wc()->update_meta_data(OrderMeta::BULK_CLOSED->value, '1');
            if (!$order->wc()->update_status(OrderStatus::PICKED_UP->value, $note)) {
                $skipped[] = new PickupAllSkip($orderId, $order->number(), __('wijziging niet bevestigd', 'minomarkt'));
                continue;
            }
            $updated++;
        }

        $outcome = new PickupAllOutcome($updated, count($orderIds), $skipped, $orderIds);

        return $skipped === []
            ? AdminActionResult::ok($this->summary($outcome), $outcome)
            : AdminActionResult::failed($this->summary($outcome), $outcome);
    }

    private function summary(PickupAllOutcome $outcome): ChatSummary
    {
        $text = Icon::PickedUp->label(sprintf(__('%1$d van de %2$d bestellingen staan nu op opgehaald.', 'minomarkt'), $outcome->updated, $outcome->total));

        if ($outcome->skipped !== []) {
            $text .= "\n" . sprintf(
                __('Overgeslagen: %s', 'minomarkt'),
                implode(', ', array_map(static fn (PickupAllSkip $skip): string => $skip->describe(), $outcome->skipped)),
            );
        }

        return ChatSummary::of($text);
    }

    private function expect(AdminActionInput $input): PickupAllInput
    {
        return $input instanceof PickupAllInput
            ? $input
            : throw InvalidAdminActionInput::forField($this->key(), 'input');
    }
}
