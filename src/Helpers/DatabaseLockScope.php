<?php

declare(strict_types=1);

namespace App\Helpers;

enum DatabaseLockScope: string
{
    case PrintJob = 'mino_print_job_';

    case PrintDispatch = 'mino_print_dispatch_';

    case PrintOrder = 'mino_print_order_';

    case PickupSlot = 'mino_slot_';

    case LoyaltyCustomer = 'mino_loyalty_customer_';

    case Coupon = 'mino_coupon_';

    case ScheduledCommand = 'mino_schedule_';

    case GoogleMenuSync = 'mino_google_menu_';

    case CustomerEmail = 'mino_customer_email_';

    case NewsletterContact = 'mino_newsletter_contact_';

    case NewsletterEntry = 'mino_newsletter_entry_';

    case FormSender = 'mino_form_sender_';

    case OptionInventoryProduct = 'mino_option_product_';

    case OptionInventoryGroup = 'mino_option_group_';

    case OptionInventoryOrder = 'mino_option_order_';

    case Reorder = 'mino_reorder_';

    case PhotoCopies = 'mino_photo_copies_';

    case OnlinePayment = 'mino_online_payment_';

    public function lockName(string $subject): string
    {
        return match ($this) {
            self::PrintJob, self::PrintDispatch, self::PrintOrder, self::PickupSlot, self::Coupon, self::ScheduledCommand, self::GoogleMenuSync, self::CustomerEmail, self::NewsletterContact, self::NewsletterEntry, self::FormSender, self::OptionInventoryProduct, self::OptionInventoryGroup, self::OptionInventoryOrder, self::Reorder, self::PhotoCopies, self::OnlinePayment => $this->value . md5($subject),
            self::LoyaltyCustomer => $this->value . $subject,
        };
    }

    public function waitSeconds(): int
    {
        return match ($this) {
            self::PrintJob, self::PrintOrder, self::PickupSlot, self::LoyaltyCustomer, self::Coupon, self::NewsletterContact, self::FormSender, self::OptionInventoryProduct, self::OptionInventoryGroup, self::OptionInventoryOrder, self::Reorder, self::OnlinePayment => 10,
            self::PrintDispatch, self::ScheduledCommand, self::GoogleMenuSync, self::CustomerEmail, self::NewsletterEntry, self::PhotoCopies => 0,
        };
    }
}
