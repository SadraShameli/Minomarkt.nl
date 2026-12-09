<?php

declare(strict_types=1);

namespace App\Admin\Interaction;

use App\Admin\Action\AdminActionInput;
use App\Admin\Action\AdminActionKey;
use App\Admin\Action\Availability\AvailabilityToggleInput;
use App\Admin\Action\Coupon\CouponCreateInput;
use App\Admin\Action\Forms\FormEntryUpdateInput;
use App\Admin\Action\Loyalty\LoyaltyAdjustInput;
use App\Admin\Action\Order\OrderCancelInput;
use App\Admin\Action\Order\OrderDelayInput;
use App\Admin\Action\Order\OrderNoteAddInput;
use App\Admin\Action\Order\OrderStatusInput;
use App\Admin\Action\Order\PickupAllInput;
use App\Admin\Action\Pickup\PickupCloseInput;
use App\Admin\Action\Pickup\PickupReopenInput;
use App\Admin\Action\Pickup\PickupRescheduleInput;
use App\Admin\Action\Print\PrintRequeueInput;
use App\Admin\Action\Print\ReceiptExportInput;
use App\Admin\Screen\ButtonTarget;
use App\Admin\Screen\CustomerLookupScreen;
use App\Admin\Screen\FormsScreen;
use App\Admin\Screen\ScreenRoute;
use App\ThirdParty\GravityForms\FormEntryOperation;

final class ActionReturn
{
    public static function forInput(AdminActionInput $input, AdminActionKey $key): ButtonTarget
    {
        return match (true) {
            $input instanceof OrderStatusInput => ButtonTarget::navigate(ScreenRoute::OrderCard, $input->context?->argument() ?? (string) $input->orderId),
            $input instanceof OrderCancelInput, $input instanceof OrderDelayInput, $input instanceof PickupRescheduleInput
                => ButtonTarget::navigate(ScreenRoute::OrderCard, (string) $input->orderId),
            $input instanceof OrderNoteAddInput => ButtonTarget::navigate(ScreenRoute::Notes, (string) $input->orderId),
            $input instanceof PrintRequeueInput, $input instanceof ReceiptExportInput => ButtonTarget::navigate(ScreenRoute::Print, (string) $input->orderId),
            $input instanceof PickupAllInput => ButtonTarget::navigate(ScreenRoute::PickupSelection),
            $input instanceof PickupCloseInput, $input instanceof PickupReopenInput => ButtonTarget::navigate(ScreenRoute::Pickup, $input->date->format('Y-m-d')),
            $input instanceof AvailabilityToggleInput => ButtonTarget::navigate(ScreenRoute::Stock, $input->view->argument(), $input->page),
            $input instanceof FormEntryUpdateInput => ButtonTarget::navigate(ScreenRoute::Forms, $input->operation === FormEntryOperation::Delete ? '' : FormsScreen::entryArgument($input->entryId)),
            $input instanceof CouponCreateInput => ButtonTarget::navigate(ScreenRoute::Coupons),
            $input instanceof LoyaltyAdjustInput => ButtonTarget::navigate(ScreenRoute::Customer, CustomerLookupScreen::profileArgument($input->userId)),
            default => self::forKey($key),
        };
    }

    public static function forForm(AdminActionKey $key, string $context): ButtonTarget
    {
        if (ctype_digit($context) && (int) $context > 0) {
            return match ($key) {
                AdminActionKey::OrderNoteAdd => ButtonTarget::navigate(ScreenRoute::Notes, $context),
                AdminActionKey::PickupReschedule => ButtonTarget::navigate(ScreenRoute::OrderCard, $context),
                AdminActionKey::LoyaltyAdjust => ButtonTarget::navigate(ScreenRoute::Customer, CustomerLookupScreen::profileArgument((int) $context)),
                default => self::forKey($key),
            };
        }

        return self::forKey($key);
    }

    private static function forKey(AdminActionKey $key): ButtonTarget
    {
        return ButtonTarget::navigate(match ($key) {
            AdminActionKey::CouponCreate, AdminActionKey::CouponDeactivate => ScreenRoute::Coupons,
            AdminActionKey::AvailabilityToggle => ScreenRoute::Stock,
            AdminActionKey::SalesRange, AdminActionKey::SalesExport => ScreenRoute::Stats,
            AdminActionKey::ReceiptExport => ScreenRoute::Print,
            AdminActionKey::CacheClear, AdminActionKey::WebhookResync, AdminActionKey::CommandMenuSync => ScreenRoute::Admin,
            default => ScreenRoute::Home,
        });
    }
}
