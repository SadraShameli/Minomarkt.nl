<?php

declare(strict_types=1);

namespace App\Cli;

use App\Admin\Interaction\SystemScreens;
use App\Admin\Screen\Screen;
use App\Cli\Schedule\ScheduleState;
use App\Order\Order;
use App\Order\OrderMeta;
use App\Order\OrderQuery;
use App\Order\OrderStatus;
use App\ThirdParty\Notifications\Chat\ChatNotificationPayload;
use App\ThirdParty\Notifications\Chat\ChatNotificationRegistry;
use App\ThirdParty\Notifications\Chat\ChatTopic;

final class StaffPrepCommand extends Command
{
    public const LEAD_MINUTES = 60;

    private const OVERDUE_LOOKBACK_HOURS = 24;

    public const COMMAND = 'mino reminders prep';

    protected string $name = self::COMMAND;

    protected string $shortDesc = 'Chat alerts for staff: prep nudge ~60 min before pickup + overdue alerts.';

    public function __construct(private readonly ChatNotificationRegistry $registry)
    {
    }

    public function handle(array $args, array $assoc): void
    {
        $tz = wp_timezone();
        $now = new \DateTimeImmutable('now', $tz);
        $prepWindow = $now->modify('+' . self::LEAD_MINUTES . ' minutes');

        $prepCount = $this->scan(
            from: $now,
            until: $prepWindow,
            sentMeta: OrderMeta::STAFF_PREP_ALERTED,
            buildAlert: static fn (Order $o): Screen => SystemScreens::prepDue($o, self::minutesBetween($now, $o->slotStart())),
            statuses: OrderStatus::stillOpenValues(),
        );

        $overdueCount = $this->scan(
            from: $now->modify('-' . self::OVERDUE_LOOKBACK_HOURS . ' hours'),
            until: $now->modify('-1 second'),
            sentMeta: OrderMeta::STAFF_OVERDUE_ALERTED,
            buildAlert: static fn (Order $o): Screen => SystemScreens::overdue($o, self::minutesBetween($o->slotEnd(), $now)),
            statuses: OrderStatus::activeValues(),
            slotField: OrderMeta::PICKUP_SLOT_END,
        );

        if ($prepCount + $overdueCount > 0) {
            ScheduleState::markDelivery(self::COMMAND);
        }

        \WP_CLI::success(sprintf('Prep alerts: %d · Overdue alerts: %d', $prepCount, $overdueCount));
    }

    /**
     * @param callable(Order): Screen $buildAlert
     * @param list<string>           $statuses
     */
    private function scan(\DateTimeImmutable $from, \DateTimeImmutable $until, OrderMeta $sentMeta, callable $buildAlert, array $statuses, OrderMeta $slotField = OrderMeta::PICKUP_SLOT_START): int
    {
        $sent = 0;
        foreach (OrderQuery::pendingReminderWindow($from, $until, $sentMeta, $statuses, $slotField) as $order) {
            $alert = $buildAlert(Order::from($order));
            if ($this->registry->dispatch(ChatNotificationPayload::staffBroadcast($alert, $alert->delivery->topic ?? ChatTopic::Alerts))) {
                $order->update_meta_data($sentMeta->value, (string) time());
                $order->save();
                $sent++;
            }
        }

        return $sent;
    }

    private static function minutesBetween(?\DateTimeImmutable $from, ?\DateTimeImmutable $until): int
    {
        return $from !== null && $until !== null ? max(0, (int) round(($until->getTimestamp() - $from->getTimestamp()) / 60)) : 0;
    }
}
