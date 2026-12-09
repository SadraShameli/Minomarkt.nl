<?php

declare(strict_types=1);

namespace App\Admin\Interaction;

use App\Admin\Action\AdminActionKey;
use App\Admin\Screen\ButtonTarget;
use App\Admin\Screen\PickupRescheduleSlotsScreen;
use App\Admin\Screen\ScreenRoute;

final readonly class PickupRescheduleChatForm
{
    public const DATE = 'date';

    public const TIME = 'time';

    public function selectionTarget(int $orderId, ?\DateTimeImmutable $day): ButtonTarget
    {
        return ButtonTarget::navigate(ScreenRoute::PickupRescheduleSlots, PickupRescheduleSlotsScreen::argument($orderId, $day));
    }

    public function build(int $orderId): ChatForm
    {
        return new ChatForm(
            sprintf(__('Afhalen verzetten · #%d', 'minomarkt'), $orderId),
            AdminActionKey::PickupReschedule,
            [
                new FormField(self::DATE, __('Op welke dag komt de klant afhalen?', 'minomarkt'), FormFieldType::Date, true, [], null, __('Stuur bijvoorbeeld vandaag, morgen of 3-10.', 'minomarkt')),
                new FormField(self::TIME, __('Hoe laat komt de klant afhalen?', 'minomarkt'), FormFieldType::Time, true, [], null, __('Stuur een tijd uit het afhaalrooster, bijvoorbeeld 17:30.', 'minomarkt')),
            ],
            (string) $orderId,
        );
    }
}
