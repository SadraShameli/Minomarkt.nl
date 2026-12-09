<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications;

use App\Admin\Actor\AdministratorRegistry;
use App\Admin\Screen\OrderCardScreen;
use App\Order\OrderHook;
use App\ThirdParty\Notifications\Chat\ChatHook;
use App\ThirdParty\Notifications\Chat\ChatNotificationPayload;
use App\ThirdParty\Notifications\Chat\ChatNotificationRegistry;
use App\ThirdParty\Notifications\Chat\ChatOrderDispatcher;
use App\ThirdParty\Notifications\Chat\ChatPlatform;
use App\ThirdParty\Notifications\Chat\ChatPlatformModule;
use App\ThirdParty\Notifications\Emails\PickupCancelledEmail;
use App\ThirdParty\Notifications\Emails\PickupConfirmationEmail;
use App\ThirdParty\Notifications\Emails\PickupReadyEmail;
use App\ThirdParty\Notifications\Emails\PickupReminderEmail;
use App\ThirdParty\Notifications\Emails\ReviewRequestEmail;
use App\ThirdParty\Notifications\Sms\BirdGateway;
use App\ThirdParty\Notifications\Sms\CustomerSmsNotifier;

final class Notifications
{
    public readonly AdministratorRegistry $administrators;

    public readonly CustomerSmsNotifier $customerSms;

    public readonly ChatNotificationRegistry $chatNotifications;

    /** @var list<ChatPlatformModule> */
    public readonly array $chatPlatforms;

    public readonly OrderCardScreen $orderCards;

    public function __construct()
    {
        add_filter('woocommerce_email_classes', [$this, 'registerEmails']);
        add_filter('woocommerce_email_actions', [$this, 'extendEmailActions']);
        add_filter('woocommerce_email_enabled_customer_processing_order', '__return_false');
        add_filter('woocommerce_email_enabled_customer_completed_order', '__return_false');

        $this->administrators = new AdministratorRegistry();

        $this->orderCards = new OrderCardScreen();
        $this->chatNotifications = new ChatNotificationRegistry();
        new ChatOrderDispatcher($this->chatNotifications, $this->orderCards);
        add_filter(ChatHook::StaffBroadcast->value, [$this, 'broadcastToStaff'], 10, 2);

        $this->customerSms = new CustomerSmsNotifier(new BirdGateway(), $this->chatNotifications);
        new OrderReadyDispatcher($this->customerSms);

        $this->chatPlatforms = ChatPlatform::modules($this->administrators);
    }

    public function broadcastToStaff(mixed $delivered, ChatNotificationPayload $payload): bool
    {
        return $this->chatNotifications->dispatch($payload) || $delivered === true;
    }

    /**
     * @param array<string, \WC_Email> $classes
     * @return array<string, \WC_Email>
     */
    public function registerEmails(array $classes): array
    {
        $classes['Mino_Pickup_Confirmation_Email'] = new PickupConfirmationEmail();
        $classes['Mino_Pickup_Reminder_Email'] = new PickupReminderEmail();
        $classes['Mino_Pickup_Ready_Email'] = new PickupReadyEmail();
        $classes['Mino_Pickup_Cancelled_Email'] = new PickupCancelledEmail();
        $classes['Mino_Review_Request_Email'] = new ReviewRequestEmail();

        return $classes;
    }

    /**
     * @param array<int, string> $actions
     * @return array<int, string>
     */
    public function extendEmailActions(array $actions): array
    {
        return array_values(array_unique(array_merge($actions, [
            OrderHook::STATUS_READY_PICKUP->value,
            OrderHook::STATUS_CANCELLED->value,
        ])));
    }
}
