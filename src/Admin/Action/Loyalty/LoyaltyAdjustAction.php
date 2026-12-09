<?php

declare(strict_types=1);

namespace App\Admin\Action\Loyalty;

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
use App\Admin\Action\ProvidesInputForm;
use App\Admin\Action\RiskLevel;
use App\Admin\Actor\AdminRole;
use App\Admin\Interaction\ChatForm;
use App\Admin\Interaction\FormSubmission;
use App\Admin\Interaction\LoyaltyAdjustChatForm;
use App\Admin\Screen\ChatSummary;
use App\Admin\Screen\Icon;
use App\Admin\Screen\LoyaltyAdjustConfirmScreen;
use App\Admin\Screen\Screen;
use App\Customer\CustomerDirectory;
use App\Customer\Points\PointsAdjuster;
use App\Customer\Points\PointsAdjustmentStatus;

final readonly class LoyaltyAdjustAction implements AdminAction, ProvidesInputForm, ConfirmationScreenProvider, LoggedToStaffChat
{
    public const CUSTOMER_PARAMETER = 'klant';

    public const POINTS_PARAMETER = 'punten';

    public const REASON_PARAMETER = 'reden';

    private const SEPARATOR = ' ';

    public function __construct(
        private PointsAdjuster $adjuster,
        private CustomerDirectory $customers,
        private LoyaltyAdjustChatForm $form = new LoyaltyAdjustChatForm(),
        private LoyaltyAdjustConfirmScreen $confirmation = new LoyaltyAdjustConfirmScreen(),
    ) {
    }

    public function key(): AdminActionKey
    {
        return AdminActionKey::LoyaltyAdjust;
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
        return ConfirmationScope::Actor;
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
    public function decodeInput(array $data): LoyaltyAdjustInput
    {
        return LoyaltyAdjustInput::fromArray($data);
    }

    public function inputFrom(ActionArguments $arguments): LoyaltyAdjustInput
    {
        [$customer, $points, $reason] = $this->parts($arguments);

        return LoyaltyAdjustInput::fromParts($this->customerId($customer), $points, $reason);
    }

    public function inputForm(ActionArguments $arguments): ?ChatForm
    {
        [$customer, $points] = $this->parts($arguments);
        if ($customer === '' || $points !== '') {
            return null;
        }

        $userId = $this->customers->findByReference($customer);

        return $userId !== null ? $this->form->build($userId) : null;
    }

    public function inputFromForm(FormSubmission $submission): LoyaltyAdjustInput
    {
        $input = LoyaltyAdjustInput::fromForm($submission);
        $this->customerId((string) $input->userId);

        return $input;
    }

    public function describe(AdminActionInput $input): ChatSummary
    {
        $input = $this->expect($input);

        return ChatSummary::of(sprintf(
            __('Mino Punten %1$s voor klant #%2$d · %3$s', 'minomarkt'),
            $input->signedDelta(),
            $input->userId,
            $input->reason,
        ));
    }

    public function confirmationScreen(ConfirmationClaim $claim, string $token): Screen
    {
        $input = $this->expect($claim->input);

        return $this->confirmation->build($input, $this->customers->profile($input->userId), $claim, $token);
    }

    public function execute(AdminActionContext $context): AdminActionResult
    {
        $input = $this->expect($context->input);
        $result = $this->adjuster->apply($input->adjustment());
        $outcome = new LoyaltyAdjustOutcome($input, $result);

        return match ($result->status) {
            PointsAdjustmentStatus::Applied => AdminActionResult::ok(ChatSummary::of(Icon::Points->label(sprintf(
                __('Het saldo van klant #%2$d is aangepast met %1$s punten. Het nieuwe saldo is %3$d.', 'minomarkt'),
                $input->signedDelta(),
                $input->userId,
                $result->balanceAfter,
            ))), $outcome),
            PointsAdjustmentStatus::Duplicate => AdminActionResult::ok(ChatSummary::of(Icon::Points->label(sprintf(
                __('Deze wijziging is al verwerkt. Het saldo is %2$d punten (referentie %1$s).', 'minomarkt'),
                $input->reference,
                $result->balanceAfter,
            ))), $outcome),
            PointsAdjustmentStatus::InsufficientBalance => AdminActionResult::failed(ChatSummary::of(Icon::Warning->label(sprintf(
                __('Het saldo blijft %1$d punten. Met een wijziging van %2$s zou het saldo onder nul komen.', 'minomarkt'),
                $result->balanceBefore,
                $input->signedDelta(),
            ))), $outcome),
            PointsAdjustmentStatus::UnknownCustomer => AdminActionResult::failed(ChatSummary::of(Icon::Warning->label(sprintf(
                __('Klant #%d is niet gevonden. Er zijn geen punten gewijzigd. Zoek de klant opnieuw op met /klant.', 'minomarkt'),
                $input->userId,
            ))), $outcome),
            PointsAdjustmentStatus::Busy => AdminActionResult::failed(ChatSummary::of(Icon::Warning->label(
                __('Het puntensaldo wordt op dit moment bijgewerkt. Probeer het zo opnieuw.', 'minomarkt'),
            )), $outcome),
            PointsAdjustmentStatus::Invalid => AdminActionResult::failed(ChatSummary::of(Icon::Warning->label(
                __('Ik kon deze puntenwijziging niet verwerken. Het saldo is niet veranderd.', 'minomarkt'),
            )), $outcome),
        };
    }

    public function staffLogLine(AdminActionResult $result): ?ChatSummary
    {
        if (!$result->outcome instanceof LoyaltyAdjustOutcome || !$result->outcome->result->status->isApplied()) {
            return null;
        }

        return ChatSummary::of(Icon::Points->label(sprintf(
            __('Mino Punten gecorrigeerd · klant #%1$d · %2$s', 'minomarkt'),
            $result->outcome->input->userId,
            $result->outcome->input->signedDelta(),
        )));
    }

    /**
     * @return array{0: string, 1: string, 2: string}
     */
    private function parts(ActionArguments $arguments): array
    {
        $customer = $arguments->parameter(self::CUSTOMER_PARAMETER);
        if ($customer !== '') {
            return [$customer, $arguments->parameter(self::POINTS_PARAMETER), $arguments->parameter(self::REASON_PARAMETER)];
        }

        [$customer, $points, $reason] = array_pad(explode(self::SEPARATOR, trim($arguments->argument), 3), 3, '');

        return [$customer, $points, $reason];
    }

    private function customerId(string $reference): int
    {
        return $this->customers->findByReference($reference)
            ?? throw InvalidAdminActionInput::forField($this->key(), LoyaltyAdjustInput::CUSTOMER_FIELD, __('Ik kan deze klant niet vinden. Gebruik het klant-ID uit /klant of het e-mailadres', 'minomarkt'));
    }

    private function expect(AdminActionInput $input): LoyaltyAdjustInput
    {
        return $input instanceof LoyaltyAdjustInput
            ? $input
            : throw InvalidAdminActionInput::forField($this->key(), 'input');
    }
}
