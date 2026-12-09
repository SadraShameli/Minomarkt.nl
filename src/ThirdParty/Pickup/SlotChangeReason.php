<?php

declare(strict_types=1);

namespace App\ThirdParty\Pickup;

enum SlotChangeReason: string
{
    case KitchenDelay = 'kitchen_delay';
    case StaffReschedule = 'staff_reschedule';

    public function label(): string
    {
        return match ($this) {
            self::KitchenDelay => __('Keukenvertraging', 'minomarkt'),
            self::StaffReschedule => __('Omgepland', 'minomarkt'),
        };
    }

    public function resetsReminderAndPrepAlert(): bool
    {
        return $this === self::StaffReschedule;
    }
}
