<?php

declare(strict_types=1);

namespace App\Core\Composition;

use App\Admin\Action\AdminActionRegistry;
use App\Admin\Action\Availability\AvailabilityToggleAction;
use App\Admin\Action\Cache\CacheClearAction;
use App\Admin\Action\Chat\CommandMenuSyncAction;
use App\Admin\Action\Chat\WebhookResyncAction;
use App\Admin\Action\Coupon\CouponCreateAction;
use App\Admin\Action\Coupon\CouponDeactivateAction;
use App\Admin\Action\Forms\FormEntryUpdateAction;
use App\Admin\Action\Loyalty\LoyaltyAdjustAction;
use App\Admin\Action\Order\OrderCancelAction;
use App\Admin\Action\Order\OrderDelayAction;
use App\Admin\Action\Order\OrderNoteAddAction;
use App\Admin\Action\Order\OrderStatusAction;
use App\Admin\Action\Order\PickupAllAction;
use App\Admin\Action\Pickup\PickupCloseAction;
use App\Admin\Action\Pickup\PickupReopenAction;
use App\Admin\Action\Pickup\PickupRescheduleAction;
use App\Admin\Action\Print\PrintRequeueAction;
use App\Admin\Action\Print\ReceiptExportAction;
use App\Admin\Action\SalesExportAction;
use App\Admin\Action\SalesRangeAction;
use App\Admin\Report\DocumentRenderer;
use App\ThirdParty\Notifications\Chat\ChatCommandSyncer;
use App\ThirdParty\Notifications\Chat\ChatPlatformModule;
use App\ThirdParty\Pickup\SlotRescheduler;
use App\ThirdParty\Printing\ReceiptRenderer;

final class AdminActions
{
    public static function build(AdminServices $services, ReceiptRenderer $receipts): AdminActionRegistry
    {
        $theme = get_template_directory();
        $documents = new DocumentRenderer($theme . '/assets/fonts/general-sans', $theme . '/dist/document-colors.json');

        return (new AdminActionRegistry())
            ->register(new OrderStatusAction())
            ->register(new OrderDelayAction(new SlotRescheduler(), $services->notifications->customerSms, $services->slots))
            ->register(new OrderCancelAction())
            ->register(new PickupAllAction())
            ->register(new AvailabilityToggleAction($services->availability, $services->availabilitySwitch))
            ->register(new PickupCloseAction($services->closures))
            ->register(new PickupReopenAction($services->closures, $services->slots))
            ->register(new CacheClearAction())
            ->register(new WebhookResyncAction($services->registrars))
            ->register(new CommandMenuSyncAction(array_map(static fn (ChatPlatformModule $module): ChatCommandSyncer => $module->commandSyncer(), $services->notifications->chatPlatforms)))
            ->register(new OrderNoteAddAction())
            ->register(new CouponCreateAction($services->coupons))
            ->register(new CouponDeactivateAction($services->coupons))
            ->register(new LoyaltyAdjustAction($services->adjuster, $services->customers))
            ->register(new PickupRescheduleAction(new SlotRescheduler(), $services->slots))
            ->register(new FormEntryUpdateAction($services->formEntries, $services->formAssignees))
            ->register(new PrintRequeueAction())
            ->register(new ReceiptExportAction($receipts, $documents))
            ->register(new SalesRangeAction())
            ->register(new SalesExportAction($documents));
    }
}
