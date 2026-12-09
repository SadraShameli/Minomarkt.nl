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
use App\Admin\Action\RiskLevel;
use App\Admin\Actor\AdminRole;
use App\Admin\Screen\ChatSummary;
use App\Admin\Screen\PickupReopenConfirmScreen;
use App\Admin\Screen\PlainText;
use App\Admin\Screen\Screen;
use App\Core\Cache\Cache;
use App\Core\Cache\CacheGroup;
use App\Order\PickupClosureRepository;
use App\ThirdParty\Pickup\PickupBookingLock;
use App\ThirdParty\Pickup\SlotEngine;

final readonly class PickupReopenAction implements AdminAction, ConfirmationScreenProvider, LoggedToStaffChat
{
    public function __construct(
        private PickupClosureRepository $closures,
        private SlotEngine $slots,
        private PickupReopenConfirmScreen $confirmation = new PickupReopenConfirmScreen(),
    ) {
    }

    public function key(): AdminActionKey
    {
        return AdminActionKey::PickupReopen;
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
        return false;
    }

    /** @param array<string, mixed> $data */
    public function decodeInput(array $data): PickupReopenInput
    {
        return PickupReopenInput::fromArray($data);
    }

    public function inputFrom(ActionArguments $arguments): PickupReopenInput
    {
        return PickupReopenInput::fromArgument($arguments->argument);
    }

    public function describe(AdminActionInput $input): ChatSummary
    {
        return ChatSummary::of(sprintf(__('Botsluiting op %s opheffen', 'minomarkt'), PlainText::date($this->expect($input)->date)));
    }

    public function confirmationScreen(ConfirmationClaim $claim, string $token): Screen
    {
        $input = $this->expect($claim->input);
        $available = $this->isUpcoming($input) && $this->closures->botClosureFor($input->date)?->postId === $input->postId;

        return $this->confirmation->build($input, $available, $claim, $token);
    }

    public function execute(AdminActionContext $context): AdminActionResult
    {
        $input = $this->expect($context->input);

        return PickupBookingLock::forDay(
            $input->date,
            fn (): AdminActionResult => $this->reopenLocked($input),
            fn (): AdminActionResult => $this->refused($input, __('De afhaaldag wordt bijgewerkt. Open de actie opnieuw.', 'minomarkt')),
        );
    }

    public function staffLogLine(AdminActionResult $result): ?ChatSummary
    {
        return $result->success ? $result->summary : null;
    }

    private function reopenLocked(PickupReopenInput $input): AdminActionResult
    {
        if (!$this->isUpcoming($input) || !$this->closures->reopen($input->date, $input->postId)) {
            return $this->refused($input, __('Deze sluiting kan niet meer worden opgeheven. Vernieuw de afhaaldag.', 'minomarkt'));
        }

        Cache::flushGroup(CacheGroup::PickupSlots);
        $window = $this->slots->pickupWindow($input->date);
        $message = $window === null
            ? __('De botsluiting op %1$s is opgeheven. De ingestelde afhaaluren houden deze dag gesloten.', 'minomarkt')
            : __('De botsluiting op %1$s is opgeheven. De ingestelde afhaaluren zijn %2$s.', 'minomarkt');

        return AdminActionResult::ok(
            ChatSummary::of(sprintf($message, PlainText::date($input->date), $window?->label() ?? '')),
            new PickupReopenOutcome($input, true),
        );
    }

    private function isUpcoming(PickupReopenInput $input): bool
    {
        return $input->date >= new \DateTimeImmutable('today', wp_timezone());
    }

    private function refused(PickupReopenInput $input, string $message): AdminActionResult
    {
        return AdminActionResult::failed(ChatSummary::of($message), new PickupReopenOutcome($input, false));
    }

    private function expect(AdminActionInput $input): PickupReopenInput
    {
        return $input instanceof PickupReopenInput
            ? $input
            : throw InvalidAdminActionInput::forField($this->key(), 'input');
    }
}
