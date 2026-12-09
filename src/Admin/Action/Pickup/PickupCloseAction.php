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
use App\Admin\Action\InvalidAdminActionInput;
use App\Admin\Action\LoggedToStaffChat;
use App\Admin\Action\OpensConfirmedResultScreen;
use App\Admin\Action\RiskLevel;
use App\Admin\Actor\AdminRole;
use App\Admin\Screen\ButtonTarget;
use App\Admin\Screen\ChatSummary;
use App\Admin\Screen\Icon;
use App\Admin\Screen\PickupCloseConfirmScreen;
use App\Admin\Screen\Screen;
use App\Admin\Screen\ScreenRoute;
use App\Core\Cache\Cache;
use App\Core\Cache\CacheGroup;
use App\Order\Order;
use App\Order\PickupClosure;
use App\Order\PickupClosureRepository;
use App\ThirdParty\Pickup\PickupBookingLock;

final readonly class PickupCloseAction implements AdminAction, ConfirmationScreenProvider, LoggedToStaffChat, OpensConfirmedResultScreen
{
    public const DATE_PARAMETER = 'datum';

    public const REASON_PARAMETER = 'reden';

    public function __construct(
        private PickupClosureRepository $closures,
        private PickupCloseConfirmScreen $confirmation = new PickupCloseConfirmScreen(),
    ) {
    }

    public function key(): AdminActionKey
    {
        return AdminActionKey::PickupClose;
    }

    public function riskLevel(): RiskLevel
    {
        return RiskLevel::High;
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
        return true;
    }

    /**
     * @param array<string, mixed> $data
     */
    public function decodeInput(array $data): PickupCloseInput
    {
        return PickupCloseInput::fromArray($data);
    }

    public function inputFrom(ActionArguments $arguments): PickupCloseInput
    {
        $date = $arguments->parameter(self::DATE_PARAMETER);

        return $date !== ''
            ? PickupCloseInput::parse($date, $arguments->parameter(self::REASON_PARAMETER))
            : PickupCloseInput::fromArgument($arguments->argument);
    }

    public function describe(AdminActionInput $input): ChatSummary
    {
        return ChatSummary::of(sprintf(__('Afhalen sluiten op %s', 'minomarkt'), $this->day($this->expect($input))));
    }

    public function confirmationScreen(ConfirmationClaim $claim, string $token): Screen
    {
        $input = $this->expect($claim->input);
        $booked = array_map(Order::from(...), $this->closures->bookedOrdersFor($input->date));

        return $this->confirmation->build($input, $booked, $this->closures->isClosed($input->date), $claim, $token);
    }

    public function execute(AdminActionContext $context): AdminActionResult
    {
        $input = $this->expect($context->input);

        return PickupBookingLock::forDay(
            $input->date,
            fn (): AdminActionResult => $this->closeLocked($input, $context),
            fn (): AdminActionResult => AdminActionResult::failed(
                ChatSummary::of(__('De afhaaldag wordt bijgewerkt. Open de actie opnieuw.', 'minomarkt')),
                new PickupCloseOutcome($input->date, [], false),
            ),
        );
    }

    public function resultTarget(AdminActionResult $result): ?ButtonTarget
    {
        return $result->success && $result->outcome instanceof PickupCloseOutcome
            ? ButtonTarget::navigate(ScreenRoute::PickupAffectedOrders, $result->outcome->date->format(PickupClosure::DATE_FORMAT))
            : null;
    }

    private function closeLocked(PickupCloseInput $input, AdminActionContext $context): AdminActionResult
    {
        if ($input->date < new \DateTimeImmutable('today', wp_timezone())) {
            return AdminActionResult::failed(
                ChatSummary::of(__('Deze afhaaldag is voorbij. Kies een nieuwe datum.', 'minomarkt')),
                new PickupCloseOutcome($input->date, [], false),
            );
        }

        PickupClosureRepository::clearCache();
        $booked = array_map(Order::from(...), $this->closures->bookedOrdersFor($input->date));
        $bookedIds = array_map(static fn (Order $order): int => $order->id(), $booked);

        if ($this->closures->isClosed($input->date)) {
            return AdminActionResult::ok(
                ChatSummary::of(Icon::Calendar->label(sprintf(__('Afhalen was op %s al gesloten.', 'minomarkt'), $this->day($input)))),
                new PickupCloseOutcome($input->date, $bookedIds, true),
            );
        }

        $this->closures->close($input->date, $input->reason, $context->actor);
        Cache::flushGroup(CacheGroup::PickupSlots);

        $text = Icon::Calendar->label(sprintf(__('Op %s is afhalen gesloten. Klanten kunnen die datum niet meer kiezen.', 'minomarkt'), $this->day($input)));
        if ($booked !== []) {
            $text .= "\n" . sprintf(
                _n('%d bestaande bestelling. Neem zelf contact op met de klant.', '%d bestaande bestellingen. Neem zelf contact op met deze klanten.', count($booked), 'minomarkt'),
                count($booked),
            );
        }

        return AdminActionResult::ok(ChatSummary::of($text), new PickupCloseOutcome($input->date, $bookedIds, false));
    }

    public function staffLogLine(AdminActionResult $result): ?ChatSummary
    {
        return $result->success && $result->outcome instanceof PickupCloseOutcome && !$result->outcome->alreadyClosed ? $result->summary : null;
    }

    private function day(PickupCloseInput $input): string
    {
        return (string) wp_date('D j M Y', $input->date->getTimestamp());
    }

    private function expect(AdminActionInput $input): PickupCloseInput
    {
        return $input instanceof PickupCloseInput
            ? $input
            : throw InvalidAdminActionInput::forField($this->key(), 'input');
    }
}
