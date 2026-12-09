<?php

declare(strict_types=1);

namespace App\Admin\Action\Coupon;

use App\Admin\Action\ActionArguments;
use App\Admin\Action\AdminAction;
use App\Admin\Action\AdminActionContext;
use App\Admin\Action\AdminActionInput;
use App\Admin\Action\AdminActionKey;
use App\Admin\Action\AdminActionResult;
use App\Admin\Action\ConfirmationScope;
use App\Admin\Action\InvalidAdminActionInput;
use App\Admin\Action\RiskLevel;
use App\Admin\Actor\AdminRole;
use App\Admin\Screen\ChatSummary;
use App\Admin\Screen\Icon;
use App\ThirdParty\Woo\CouponDeactivateStatus;
use App\ThirdParty\Woo\CouponManager;

final readonly class CouponDeactivateAction implements AdminAction
{
    public function __construct(private CouponManager $coupons)
    {
    }

    public function key(): AdminActionKey
    {
        return AdminActionKey::CouponDeactivate;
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
        return false;
    }

    /** @param array<string, mixed> $data */
    public function decodeInput(array $data): CouponDeactivateInput
    {
        return CouponDeactivateInput::fromArray($data);
    }

    public function inputFrom(ActionArguments $arguments): CouponDeactivateInput
    {
        return CouponDeactivateInput::fromArgument($arguments->argument);
    }

    public function describe(AdminActionInput $input): ChatSummary
    {
        $input = $this->expect($input);

        return ChatSummary::of(sprintf(__('Kortingscode %s uitschakelen voor nieuwe bestellingen.', 'minomarkt'), $input->code));
    }

    public function execute(AdminActionContext $context): AdminActionResult
    {
        $input = $this->expect($context->input);
        $status = $this->coupons->deactivate($input->couponId, $input->code);
        $outcome = new CouponDeactivateOutcome($status, $input);

        return $status === CouponDeactivateStatus::Deactivated
            ? AdminActionResult::ok(ChatSummary::of(Icon::Off->label($status->message($input->code))), $outcome)
            : AdminActionResult::failed(ChatSummary::of(Icon::Warning->label($status->message($input->code))), $outcome);
    }

    private function expect(AdminActionInput $input): CouponDeactivateInput
    {
        return $input instanceof CouponDeactivateInput ? $input : throw InvalidAdminActionInput::forField($this->key(), 'coupon');
    }
}
