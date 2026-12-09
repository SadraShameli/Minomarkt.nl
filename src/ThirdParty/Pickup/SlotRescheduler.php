<?php

declare(strict_types=1);

namespace App\ThirdParty\Pickup;

use App\Cli\PickupReminderCommand;
use App\Cli\StaffPrepCommand;
use App\Order\Order;
use App\Order\OrderHook;
use App\Order\OrderMeta;

final class SlotRescheduler
{
    public function move(Order $order, \DateTimeImmutable $start, \DateTimeImmutable $end, SlotChangeReason $reason, string $actor): void
    {
        $tz = wp_timezone();
        $start = $start->setTimezone($tz);
        $end = $end->setTimezone($tz);
        $previous = $order->slotLabel();

        $order->setSlot($start, $end);

        $wc = $order->wc();
        $resets = $this->flagsToReset($start, $reason);
        if ($resets !== []) {
            foreach ($resets as $flag) {
                $wc->delete_meta_data($flag->value);
            }
            $wc->save();
        }

        $wc->add_order_note($this->note($previous, $order->slotLabel(), $reason, sanitize_text_field($actor)));

        do_action(OrderHook::SLOT_CHANGED->value, $order->id(), $wc);
    }

    /**
     * @return list<OrderMeta>
     */
    private function flagsToReset(\DateTimeImmutable $start, SlotChangeReason $reason): array
    {
        $secondsAway = $start->getTimestamp() - time();
        if ($secondsAway <= 0) {
            return [];
        }

        $flags = [OrderMeta::STAFF_OVERDUE_ALERTED];
        if (!$reason->resetsReminderAndPrepAlert()) {
            return $flags;
        }

        if ($secondsAway > StaffPrepCommand::LEAD_MINUTES * MINUTE_IN_SECONDS) {
            $flags[] = OrderMeta::STAFF_PREP_ALERTED;
        }

        if ($secondsAway > PickupReminderCommand::LEAD_HOURS * HOUR_IN_SECONDS) {
            $flags[] = OrderMeta::PICKUP_REMINDER_SENT;
        }

        return $flags;
    }

    private function note(string $previous, string $current, SlotChangeReason $reason, string $actor): string
    {
        if ($previous === '') {
            return sprintf(
                __('Afhaalmoment ingesteld op %1$s (%2$s, door %3$s).', 'minomarkt'),
                $current,
                $reason->label(),
                $actor,
            );
        }

        return sprintf(
            __('Afhaalmoment gewijzigd van %1$s naar %2$s (%3$s, door %4$s).', 'minomarkt'),
            $previous,
            $current,
            $reason->label(),
            $actor,
        );
    }
}
