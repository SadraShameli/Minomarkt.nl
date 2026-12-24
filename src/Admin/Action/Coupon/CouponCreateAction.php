<?php

declare(strict_types=1);

namespace App\Admin\Action\Coupon;

use App\Admin\Action\AbstractAdminAction;
use App\Admin\Action\ActionArguments;
use App\Admin\Action\ActionPolicy;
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
use App\Admin\Interaction\CouponChatForm;
use App\Admin\Interaction\FormField;
use App\Admin\Interaction\FormSubmission;
use App\Admin\Screen\ChatSummary;
use App\Admin\Screen\CouponCreateConfirmScreen;
use App\Admin\Screen\CouponLines;
use App\Admin\Screen\Icon;
use App\Admin\Screen\Screen;
use App\ThirdParty\Woo\CouponManager;

final readonly class CouponCreateAction extends AbstractAdminAction implements ProvidesInputForm, ConfirmationScreenProvider, LoggedToStaffChat
{
    public function __construct(
        private CouponManager $coupons,
        private CouponChatForm $form = new CouponChatForm(),
        private CouponCreateConfirmScreen $confirmation = new CouponCreateConfirmScreen(),
    ) {
    }

    protected function policy(): ActionPolicy
    {
        return new ActionPolicy(
            key: AdminActionKey::CouponCreate,
            risk: RiskLevel::High,
            role: AdminRole::Owner,
            scope: ConfirmationScope::Actor,
            needsConfirmation: true,
            touchesPersonalData: false,
        );
    }

    /**
     * @param array<string, mixed> $data
     */
    public function decodeInput(array $data): CouponCreateInput
    {
        return CouponCreateInput::fromArray($data);
    }

    public function inputFrom(ActionArguments $arguments): CouponCreateInput
    {
        $submission = $this->form->build()->submit($arguments->parameters);
        if ($submission instanceof FormField) {
            throw InvalidAdminActionInput::forField($this->key(), $submission->key, $submission->hint());
        }

        return $this->inputFromForm($submission);
    }

    public function inputForm(ActionArguments $arguments): ChatForm
    {
        return $this->form->build();
    }

    public function inputFromForm(FormSubmission $submission): CouponCreateInput
    {
        return CouponCreateInput::fromForm($submission);
    }

    public function describe(AdminActionInput $input): ChatSummary
    {
        $input = $this->expect($input);

        return ChatSummary::of(sprintf(__('Kortingscode %1$s aanmaken · %2$s', 'minomarkt'), $input->code, CouponLines::forInput($input)));
    }

    public function confirmationScreen(ConfirmationClaim $claim, string $token): Screen
    {
        $input = $this->expect($claim->input);

        return $this->confirmation->build($input, $this->coupons->exists($input->code), $claim, $token);
    }

    public function execute(AdminActionContext $context): AdminActionResult
    {
        $input = $this->expect($context->input);
        $result = $this->coupons->create($input->request(sprintf(
            __('Aangemaakt via %1$s door %2$s', 'minomarkt'),
            $context->actor->via(),
            $context->actor->displayName,
        )));
        $outcome = new CouponCreateOutcome($result->status, $input, $result->couponId);

        if (!$result->isCreated()) {
            return AdminActionResult::failed(ChatSummary::of(Icon::Warning->label($result->message())), $outcome);
        }

        return AdminActionResult::ok(
            ChatSummary::of(Icon::Coupon->label($result->message()) . "\n" . CouponLines::forInput($input)),
            $outcome,
        );
    }

    public function staffLogLine(AdminActionResult $result): ?ChatSummary
    {
        return $result->success ? $result->summary : null;
    }

    private function expect(AdminActionInput $input): CouponCreateInput
    {
        return $this->inputOf(CouponCreateInput::class, $input);
    }
}
