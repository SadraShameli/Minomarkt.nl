<?php

declare(strict_types=1);

namespace App\Cli;

use App\Cli\Schedule\ScheduleState;
use App\Order\Order;
use App\Order\OrderMeta;
use App\Order\OrderQuery;
use App\Order\OrderStatus;
use App\ThirdParty\Notifications\Emails\PickupReminderEmail;
use App\ThirdParty\Notifications\Emails\EmailSubmissionOutcome;

final class PickupReminderCommand extends Command
{
    public const LEAD_HOURS = 4;

    public const MIN_NOTICE_HOURS = 6;

    private const DRY_RUN_FLAG = 'dry-run';

    private const ORDER_FLAG = 'order';

    public const COMMAND = 'mino reminders pickup';

    protected string $name = self::COMMAND;

    protected string $shortDesc = 'Verstuur de afhaalherinnering (e-mail) voor bestellingen die binnen 4 uur afgehaald worden. --dry-run verstuurt en bewaart niets. --order=<id> negeert het tijdvenster en een eerdere herinnering, maar nooit de status- en besteltijdregel.';

    public function handle(array $args, array $assoc): void
    {
        $dryRun = (bool) \WP_CLI\Utils\get_flag_value($assoc, self::DRY_RUN_FLAG, false);
        $orderId = (int) \WP_CLI\Utils\get_flag_value($assoc, self::ORDER_FLAG, 0);
        $now = new \DateTimeImmutable('now', wp_timezone());

        $orders = $orderId > 0
            ? $this->single($orderId)
            : OrderQuery::pendingReminderWindow($now, $now->modify('+' . self::LEAD_HOURS . ' hours'), OrderMeta::PICKUP_REMINDER_SENT, OrderStatus::activeValues());

        if ($orders === []) {
            \WP_CLI::log('Geen afhaalherinneringen te versturen.');

            return;
        }

        $email = \WC()->mailer()->get_emails()['Mino_Pickup_Reminder_Email'] ?? null;
        if (!$email instanceof PickupReminderEmail) {
            \WP_CLI::error('De e-mail PickupReminderEmail is niet geregistreerd.');

            return;
        }

        $sent = 0;
        $skipped = 0;
        $failed = [];
        foreach ($orders as $order) {
            $number = $order->get_order_number();
            $skipReason = $this->skipReason($order);
            if ($skipReason !== null) {
                \WP_CLI::log(sprintf('#%s overgeslagen: %s', $number, $skipReason));
                $skipped++;

                continue;
            }

            if ($dryRun) {
                \WP_CLI::log(sprintf('#%s (dry run) krijgt een herinnering', $number));
                $sent++;

                continue;
            }

            try {
                $outcome = $email->withLockedOrder((int) $order->get_id(), function (\WC_Order $fresh) use ($email, $orderId): EmailSubmissionOutcome {
                    if ($orderId === 0 && (string) $fresh->get_meta(OrderMeta::PICKUP_REMINDER_SENT->value) !== '') {
                        return EmailSubmissionOutcome::AlreadyAccepted;
                    }
                    if ($this->skipReason($fresh) !== null) {
                        return EmailSubmissionOutcome::Ineligible;
                    }
                    $outcome = $email->submit((int) $fresh->get_id(), $fresh);
                    if ($outcome === EmailSubmissionOutcome::Accepted) {
                        $fresh->update_meta_data(OrderMeta::PICKUP_REMINDER_SENT->value, (string) time());
                        $fresh->save();
                    }

                    return $outcome;
                });
                \WP_CLI::log(sprintf('#%s %s', $number, $outcome->label()));
                if ($outcome === EmailSubmissionOutcome::Accepted) {
                    $sent++;
                } elseif ($outcome->shouldRetry()) {
                    $failed[] = (int) $order->get_id();
                } else {
                    $skipped++;
                }
            } catch (\Throwable $error) {
                \WP_CLI::warning(sprintf('#%s mislukt: %s', $number, $error->getMessage()));
                $failed[] = (int) $order->get_id();
            }
        }

        if ($sent > 0 && !$dryRun) {
            ScheduleState::markDelivery(self::COMMAND);
        }

        if ($failed !== []) {
            \WP_CLI::error(sprintf('Verstuurd: %d, overgeslagen: %d, mislukt: #%s. Mislukte verzendingen blijven beschikbaar voor een volgende poging.', $sent, $skipped, implode(', #', $failed)));

            return;
        }

        \WP_CLI::success($dryRun
            ? sprintf('Dry run, er is niets verstuurd of bewaard. Zou versturen: %d, overslaan: %d.', $sent, $skipped)
            : sprintf('Afhaalherinneringen verstuurd: %d, overgeslagen: %d.', $sent, $skipped));
    }

    /**
     * @return list<\WC_Order>
     */
    private function single(int $orderId): array
    {
        $order = wc_get_order($orderId);
        if (!$order instanceof \WC_Order) {
            \WP_CLI::error(sprintf('Bestelling %d bestaat niet.', $orderId));

            return [];
        }

        return [$order];
    }

    private function skipReason(\WC_Order $order): ?string
    {
        if (!in_array($order->get_status(), OrderStatus::activeValues(), true)) {
            return sprintf('status "%s" is niet actief', $order->get_status());
        }

        if (!$this->placedWithEnoughNotice($order)) {
            return sprintf('minder dan %d uur voor het afhaalmoment besteld', self::MIN_NOTICE_HOURS);
        }

        return null;
    }

    private function placedWithEnoughNotice(\WC_Order $order): bool
    {
        $slotStart = Order::from($order)->slotStart();
        $created = $order->get_date_created();
        if ($slotStart === null || $created === null) {
            return false;
        }

        return $slotStart->getTimestamp() - $created->getTimestamp() >= self::MIN_NOTICE_HOURS * HOUR_IN_SECONDS;
    }
}
