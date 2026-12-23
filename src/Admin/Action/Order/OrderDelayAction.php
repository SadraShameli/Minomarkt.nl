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
use App\Admin\Screen\PlainText;
use App\Admin\Screen\ScreenRoute;
use App\Order\Order;
use App\Order\OrderHook;
use App\Shop\ShopFacts;
use App\ThirdParty\Notifications\Sms\CustomerSmsNotifier;
use App\ThirdParty\Notifications\Sms\SmsPurpose;
use App\ThirdParty\Pickup\PickupBookingLock;
use App\ThirdParty\Pickup\SlotAvailability;
use App\ThirdParty\Pickup\SlotChangeReason;
use App\ThirdParty\Pickup\SlotEngine;
use App\ThirdParty\Pickup\SlotRescheduler;

final readonly class OrderDelayAction implements AdminAction, RefreshesSourceScreen
{
    public const DELAY_MINUTES = 15;

    public function __construct(
        private SlotRescheduler $rescheduler,
        private CustomerSmsNotifier $sms,
        private SlotEngine $slots = new SlotEngine(),
    ) {
    }

    public function key(): AdminActionKey
    {
        return AdminActionKey::OrderDelay;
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
    public function decodeInput(array $data): OrderDelayInput
    {
        return OrderDelayInput::fromArray($data);
    }

    public function inputFrom(ActionArguments $arguments): OrderDelayInput
    {
        return OrderDelayInput::fromArgument($arguments->argument);
    }

    public function describe(AdminActionInput $input): ChatSummary
    {
        return ChatSummary::of(sprintf(__('Afhaaltijd van bestelling #%1$d met %2$d minuten uitstellen', 'minomarkt'), $this->expect($input)->orderId, self::DELAY_MINUTES));
    }

    public function execute(AdminActionContext $context): AdminActionResult
    {
        $input = $this->expect($context->input);

        return PickupBookingLock::forOrder(
            $input->orderId,
            fn (): AdminActionResult => $this->delayLocked($input, $context->actor->displayName),
            fn (): AdminActionResult => $this->busy($input),
        );
    }

    private function delayLocked(OrderDelayInput $input, string $actor): AdminActionResult
    {
        $order = Order::findFresh($input->orderId);
        if ($order === null) {
            return $this->refused($input->orderId, sprintf(__('Bestelling #%d niet gevonden', 'minomarkt'), $input->orderId));
        }

        $current = OrderDelayInput::forOrder($order);
        if ($current === null) {
            do_action(OrderHook::CARD_STALE->value, $order->id());

            return $this->refused($order->id(), sprintf(__('Je kunt de afhaaltijd niet uitstellen. De huidige status is ‘%s’.', 'minomarkt'), $order->statusLabel()));
        }

        $start = $order->slotStart();
        $end = $order->slotEnd();
        if ($start === null || $end === null || $current->slotStart !== $input->slotStart) {
            do_action(OrderHook::CARD_STALE->value, $order->id());

            return $this->refused($order->id(), __('De afhaaltijd is inmiddels veranderd. Open de bijgewerkte bestelling voordat je de tijd opnieuw aanpast.', 'minomarkt'));
        }

        $delay = new \DateInterval(sprintf('PT%dM', self::DELAY_MINUTES));
        $newStart = $start->add($delay);
        $newEnd = $end->add($delay);
        $availability = PickupBookingLock::forSlot(
            $newStart,
            function () use ($order, $newStart, $newEnd, $actor): SlotAvailability {
                $this->slots->refreshAvailability();
                $availability = $this->slots->delayAvailability($newStart, $newEnd, $order->id());
                if ($availability === SlotAvailability::Offered) {
                    $this->rescheduler->move($order, $newStart, $newEnd, SlotChangeReason::KitchenDelay, $actor);
                }

                return $availability;
            },
            static fn (): ?SlotAvailability => null,
        );
        if ($availability !== SlotAvailability::Offered) {
            return match ($availability) {
                null => $this->busy($input),
                SlotAvailability::Full => $this->refused($order->id(), __('Afhaaltijd behouden. Het latere afhaalmoment is vol.', 'minomarkt')),
                SlotAvailability::NotOffered => $this->refused($order->id(), __('Afhaaltijd behouden. Het latere afhaalmoment valt buiten de geldige afhaaltijden.', 'minomarkt')),
            };
        }

        return $this->notifyCustomer($order, $newStart);
    }

    private function notifyCustomer(Order $order, \DateTimeImmutable $newStart): AdminActionResult
    {
        try {
            $sms = $this->sms->send(
                $order,
                sprintf(
                    __('Hallo %1$s! Je bestelling %2$s bij %3$s is iets later klaar. Nieuwe afhaaltijd: %4$s. Sorry voor het wachten!', 'minomarkt'),
                    $order->effectiveCollectorName(),
                    $order->number(),
                    ShopFacts::name(),
                    (string) wp_date('H:i', $newStart->getTimestamp()),
                ),
                SmsPurpose::Delay,
            );
        } catch (\Throwable $error) {
            error_log(sprintf('[Mino delay SMS] order=%d: %s', $order->id(), $error::class));
            $sms = null;
        }
        $pickup = PlainText::dateTime($newStart);
        $message = $sms?->message() ?? __('De sms-status kon niet worden vastgesteld.', 'minomarkt');
        if ($sms?->isSent() !== true) {
            $message .= ' ' . __('Bel de klant om de nieuwe tijd door te geven.', 'minomarkt');
        }

        return AdminActionResult::ok(
            ChatSummary::of(Icon::Delay->label(sprintf(__('De afhaaltijd is verzet naar %1$s. %2$s', 'minomarkt'), $pickup, $message))),
            new OrderDelayOutcome($order->id(), $newStart, $sms),
        );
    }

    public function sourceScreen(AdminActionInput $input): ButtonTarget
    {
        return ButtonTarget::navigate(ScreenRoute::OrderCard, (string) $this->expect($input)->orderId);
    }

    private function refused(int $orderId, string $reason): AdminActionResult
    {
        return AdminActionResult::failed(ChatSummary::of($reason), new OrderDelayOutcome($orderId, null, null));
    }

    private function busy(OrderDelayInput $input): AdminActionResult
    {
        return $this->refused($input->orderId, __('De afhaaltijd wordt bijgewerkt. Probeer het zo opnieuw.', 'minomarkt'));
    }

    private function expect(AdminActionInput $input): OrderDelayInput
    {
        return $input instanceof OrderDelayInput
            ? $input
            : throw InvalidAdminActionInput::forField($this->key(), 'input');
    }
}
