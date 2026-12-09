<?php

declare(strict_types=1);

namespace App\Admin\Action\Pickup;

use App\Admin\Action\ActionArguments;
use App\Admin\Action\AdminAction;
use App\Admin\Action\AdminActionContext;
use App\Admin\Action\AdminActionInput;
use App\Admin\Action\AdminActionKey;
use App\Admin\Action\AdminActionResult;
use App\Admin\Action\ConfirmationClaim;
use App\Admin\Action\ConfirmationScope;
use App\Admin\Action\ConfirmationScreenProvider;
use App\Admin\Action\DateArgument;
use App\Admin\Action\InvalidAdminActionInput;
use App\Admin\Action\LoggedToStaffChat;
use App\Admin\Action\OffersSelectionScreen;
use App\Admin\Action\ProvidesInputForm;
use App\Admin\Action\RiskLevel;
use App\Admin\Actor\ActorIdentity;
use App\Admin\Actor\AdminRole;
use App\Admin\Interaction\ChatForm;
use App\Admin\Interaction\FormSubmission;
use App\Admin\Interaction\PickupRescheduleChatForm;
use App\Admin\Screen\ButtonTarget;
use App\Admin\Screen\ChatSummary;
use App\Admin\Screen\Icon;
use App\Admin\Screen\PickupRescheduleConfirmScreen;
use App\Admin\Screen\PlainText;
use App\Admin\Screen\Screen;
use App\Order\Order;
use App\Order\OrderHook;
use App\Order\OrderStatus;
use App\ThirdParty\Pickup\PickupBookingLock;
use App\ThirdParty\Pickup\SlotChangeReason;
use App\ThirdParty\Pickup\SlotEngine;
use App\ThirdParty\Pickup\SlotRescheduler;

final readonly class PickupRescheduleAction implements AdminAction, ProvidesInputForm, ConfirmationScreenProvider, LoggedToStaffChat, OffersSelectionScreen
{
    public const ORDER_PARAMETER = 'nummer';

    public const DATE_PARAMETER = 'datum';

    public const TIME_PARAMETER = 'tijd';

    private const SEPARATOR = ' ';

    private const NUMBER_PREFIX = '#';

    public function __construct(
        private SlotRescheduler $rescheduler,
        private SlotEngine $slots,
        private PickupRescheduleChatForm $form = new PickupRescheduleChatForm(),
        private PickupRescheduleConfirmScreen $confirmation = new PickupRescheduleConfirmScreen(),
    ) {
    }

    public function key(): AdminActionKey
    {
        return AdminActionKey::PickupReschedule;
    }

    public function riskLevel(): RiskLevel
    {
        return RiskLevel::Medium;
    }

    public function requiredRole(): AdminRole
    {
        return AdminRole::Owner;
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
        return false;
    }

    /**
     * @param array<string, mixed> $data
     */
    public function decodeInput(array $data): PickupRescheduleInput
    {
        return PickupRescheduleInput::fromArray($data);
    }

    public function inputFrom(ActionArguments $arguments): PickupRescheduleInput
    {
        if (PickupRescheduleInput::isCompact($arguments->argument)) {
            return $this->withCurrentSlot(PickupRescheduleInput::fromArgument($arguments->argument));
        }

        [$order, $date, $time] = $this->parts($arguments);

        return $this->withCurrentSlot(PickupRescheduleInput::parse($order, $date, $time));
    }

    public function selectionTarget(ActionArguments $arguments): ?ButtonTarget
    {
        [$order, $date, $time] = $this->parts($arguments);
        $number = ltrim($order, self::NUMBER_PREFIX);
        $day = $date !== '' ? DateArgument::date($date) : null;
        if ($time !== '' || !ctype_digit($number) || (int) $number <= 0 || ($date !== '' && $day === null)) {
            return null;
        }

        return $this->form->selectionTarget((int) $number, $day);
    }

    public function inputForm(ActionArguments $arguments): ?ChatForm
    {
        if (PickupRescheduleInput::isCompact($arguments->argument)) {
            return null;
        }

        [$order, $date] = $this->parts($arguments);
        $number = ltrim($order, self::NUMBER_PREFIX);
        if ($date !== '' || !ctype_digit($number) || Order::find((int) $number) === null) {
            return null;
        }

        return $this->form->build((int) $number);
    }

    public function inputFromForm(FormSubmission $submission): PickupRescheduleInput
    {
        return $this->withCurrentSlot(PickupRescheduleInput::fromForm($submission));
    }

    public function describe(AdminActionInput $input): ChatSummary
    {
        $input = $this->expect($input);

        return ChatSummary::of(sprintf(
            __('#%1$d verzetten naar %2$s%3$s', 'minomarkt'),
            $input->orderId,
            wp_date('D j M · H:i', $input->start->getTimestamp()),
            $input->force ? __(' (overboeken)', 'minomarkt') : '',
        ));
    }

    public function confirmationScreen(ConfirmationClaim $claim, string $token): Screen
    {
        $input = $this->expect($claim->input);

        return $this->confirmation->build($input, $this->assess($input), $claim, $token);
    }

    public function execute(AdminActionContext $context): AdminActionResult
    {
        $input = $this->expect($context->input);
        $busy = fn (): AdminActionResult => $this->refused($input, null, __('Het afhaalmoment wordt bijgewerkt. Open de actie opnieuw.', 'minomarkt'));

        return PickupBookingLock::forOrder(
            $input->orderId,
            fn (): AdminActionResult => PickupBookingLock::forSlot(
                $input->start,
                fn (): AdminActionResult => $this->moveLocked($input, $context->actor),
                $busy,
            ),
            $busy,
        );
    }

    public function staffLogLine(AdminActionResult $result): ?ChatSummary
    {
        return $result->success ? $result->summary : null;
    }

    public function assess(PickupRescheduleInput $input): PickupRescheduleAssessment
    {
        return $this->assessOrder($input, Order::find($input->orderId));
    }

    private function assessOrder(PickupRescheduleInput $input, ?Order $order): PickupRescheduleAssessment
    {
        if ($order === null) {
            return PickupRescheduleAssessment::refused(null, sprintf(__('Bestelling #%d niet gevonden', 'minomarkt'), $input->orderId));
        }

        if (!in_array($order->status(), OrderStatus::activeValues(), true)) {
            return PickupRescheduleAssessment::refused($order, sprintf(__('Je kunt deze bestelling niet meer verzetten. De huidige status is ‘%s’.', 'minomarkt'), $order->statusLabel()));
        }

        if ($input->start <= new \DateTimeImmutable('now', wp_timezone())) {
            return PickupRescheduleAssessment::refused($order, __('Die datum en tijd zijn al voorbij. Kies een nieuw afhaalmoment.', 'minomarkt'));
        }

        $current = $order->slotStart()?->getTimestamp();
        if ($input->expectedSlotStart !== null && ($current ?? 0) !== $input->expectedSlotStart) {
            return PickupRescheduleAssessment::refused($order, __('De afhaaltijd is inmiddels veranderd. Open de bestelling opnieuw.', 'minomarkt'));
        }
        if ($current === $input->start->getTimestamp()) {
            return PickupRescheduleAssessment::refused($order, __('De bestelling staat al op dit afhaalmoment.', 'minomarkt'));
        }

        $slot = $this->slots->bookableSlotAt($input->start, $order->id());
        if ($slot === null) {
            return PickupRescheduleAssessment::refused($order, __('Dit tijdstip is niet beschikbaar op die datum. Kies een afhaalmoment uit het dagrooster.', 'minomarkt'));
        }

        return PickupRescheduleAssessment::allowed($order, $slot->end, $slot->remaining, $slot->capacity);
    }

    private function moveLocked(PickupRescheduleInput $input, ActorIdentity $actor): AdminActionResult
    {
        $this->slots->refreshAvailability();
        $assessment = $this->assessOrder($input, Order::findFresh($input->orderId));
        $order = $assessment->order;
        $end = $assessment->end;
        if ($assessment->isRefused() || $order === null || $end === null) {
            if ($order !== null) {
                do_action(OrderHook::CARD_STALE->value, $order->id());
            }

            return $this->refused($input, $order, $assessment->refusal);
        }

        $full = $assessment->isFull();
        if ($full && !$input->force) {
            return $this->refused($input, $order, sprintf(__('Alle %d plaatsen zijn inmiddels bezet. Open de actie opnieuw om een andere tijd te kiezen.', 'minomarkt'), $assessment->capacity));
        }

        $previous = $order->slotStart();
        $slot = PlainText::dateTimeRange($input->start, $end);
        $this->rescheduler->move($order, $input->start, $end, SlotChangeReason::StaffReschedule, sprintf('%s (%s)', $actor->displayName, $actor->via()));

        if ($full) {
            $order->wc()->add_order_note(sprintf(
                __('Toch ingepland in een vol afhaalmoment: %1$s (door %2$s).', 'minomarkt'),
                $slot,
                $actor->displayName,
            ));
        }

        return AdminActionResult::ok(
            ChatSummary::of(Icon::Time->label(sprintf(
                __('Bestelling #%1$s staat nu op %2$s%3$s. Geef de nieuwe afhaaltijd zelf door aan de klant.', 'minomarkt'),
                $order->number(),
                $slot,
                $full ? __(' (in een vol afhaalmoment)', 'minomarkt') : '',
            ))),
            new PickupRescheduleOutcome($input, $previous, true, $full),
        );
    }

    private function withCurrentSlot(PickupRescheduleInput $input): PickupRescheduleInput
    {
        $order = Order::find($input->orderId);

        return $order === null ? $input : $input->expectingSlot($order->slotStart());
    }

    private function refused(PickupRescheduleInput $input, ?Order $order, string $reason): AdminActionResult
    {
        return AdminActionResult::failed(
            ChatSummary::of(Icon::Warning->label($reason)),
            new PickupRescheduleOutcome($input, $order?->slotStart(), false, false, $reason),
        );
    }

    /**
     * @return array{0: string, 1: string, 2: string}
     */
    private function parts(ActionArguments $arguments): array
    {
        $order = $arguments->parameter(self::ORDER_PARAMETER);
        if ($order !== '') {
            return [$order, $arguments->parameter(self::DATE_PARAMETER), $arguments->parameter(self::TIME_PARAMETER)];
        }

        [$order, $date, $time] = array_pad(explode(self::SEPARATOR, trim($arguments->argument), 3), 3, '');

        return [$order, $date, trim($time)];
    }

    private function expect(AdminActionInput $input): PickupRescheduleInput
    {
        return $input instanceof PickupRescheduleInput
            ? $input
            : throw InvalidAdminActionInput::forField($this->key(), 'input');
    }
}
