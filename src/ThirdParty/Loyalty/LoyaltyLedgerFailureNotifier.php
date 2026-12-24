<?php

declare(strict_types=1);

namespace App\ThirdParty\Loyalty;

use App\Admin\Interaction\SystemScreens;
use App\Order\Order;
use App\ThirdParty\Notifications\Chat\ChatTopic;
use App\ThirdParty\Notifications\Chat\StaffAlerts;
use App\ThirdParty\Notifications\Emails\AdminAlertMail;
use App\ThirdParty\Notifications\Emails\Reading\MailRow;

final class LoyaltyLedgerFailureNotifier
{
    public const SHORTFALL_TRANSIENT = 'mino_loyalty_shortfall_';

    private const LOG_PREFIX = '[Mino Punten]';

    public function ledgerWriteFailed(\WC_Order $order, \Throwable $error, LedgerTrigger $trigger): void
    {
        $detail = sprintf('%s: %s', $trigger->label(), $error->getMessage());

        $this->log($order->get_id(), sprintf('ledger write failed (%s): %s', $trigger->value, $error->getMessage()));
        $this->note($order, sprintf(
            __('Mino Punten: de puntenboeking is mislukt (%s). Controleer het puntensaldo van de klant en sla de bestelling opnieuw op om het opnieuw te proberen.', 'minomarkt'),
            $detail,
        ));
        $this->escalate($order, __('Mino Punten-boeking mislukt', 'minomarkt'), $detail);
    }

    public function redemptionShortfall(\WC_Order $order, int $needed, int $available): void
    {
        $key = self::SHORTFALL_TRANSIENT . $order->get_id();
        $signature = (string) max(0, $needed - $available);
        if (get_transient($key) === $signature) {
            return;
        }
        set_transient($key, $signature, DAY_IN_SECONDS);

        $detail = sprintf(__('nodig %1$d punten, beschikbaar %2$d punten', 'minomarkt'), $needed, $available);

        $this->log($order->get_id(), sprintf('redemption shortfall: needed=%d available=%d', $needed, $available));
        $this->note($order, sprintf(
            __('Mino Punten: onvoldoende saldo voor deze korting (%s). Alleen het beschikbare saldo is ingewisseld; controleer deze bestelling.', 'minomarkt'),
            $detail,
        ));
        $this->escalate($order, __('Mino Punten-saldo onvoldoende', 'minomarkt'), $detail);
    }

    public function negativeBalanceDetected(int $userId, int $rawBalance, int $orderId): void
    {
        $detail = sprintf(__('klant #%1$d heeft een negatief saldo van %2$d punten', 'minomarkt'), $userId, $rawBalance);

        $this->log($orderId, sprintf('negative balance: user=%d raw=%d', $userId, $rawBalance));

        $order = wc_get_order($orderId);
        if (!$order instanceof \WC_Order) {
            return;
        }

        $this->note($order, sprintf(__('Mino Punten: %s.', 'minomarkt'), $detail));
        $this->escalate($order, __('Negatief Mino Punten-saldo', 'minomarkt'), $detail);
    }

    public function lockTimeout(\WC_Order $order, LedgerTrigger $trigger): void
    {
        $this->log($order->get_id(), sprintf('customer lock timeout (%s)', $trigger->value));
        $this->note($order, sprintf(
            __('Mino Punten: de puntenboeking kon niet worden vergrendeld (%s) en is overgeslagen. Sla de bestelling opnieuw op om het opnieuw te proberen.', 'minomarkt'),
            $trigger->label(),
        ));
        $this->escalate($order, __('Mino Punten-boeking overgeslagen', 'minomarkt'), $trigger->label());
    }

    public function checkoutRejected(\WC_Order $order, CheckoutRejectionReason $reason): void
    {
        $this->log($order->get_id(), sprintf('checkout rejected (%s)', $reason->value));
        $this->note($order, $reason->orderNote());
    }

    private function log(int $orderId, string $message): void
    {
        error_log(sprintf('%s order=%d: %s', self::LOG_PREFIX, $orderId, $message));
    }

    private function note(\WC_Order $order, string $message): void
    {
        if ($order->get_id() <= 0) {
            return;
        }

        try {
            $order->add_order_note($message);
        } catch (\Throwable $e) {
            $this->log($order->get_id(), sprintf('order note failed: %s', $e->getMessage()));
        }
    }

    private function escalate(\WC_Order $order, string $title, string $detail): void
    {
        try {
            $number = (string) $order->get_order_number();
            $editUrl = $order->get_edit_order_url();

            $this->alertStaff($order, $title, $detail);
            $this->mailAdmin($order->get_id(), $number, $title, $detail, $editUrl);
        } catch (\Throwable $e) {
            $this->log($order->get_id(), sprintf('escalation failed: %s', $e->getMessage()));
        }
    }

    private function alertStaff(\WC_Order $order, string $title, string $detail): void
    {
        try {
            if (!StaffAlerts::broadcast(SystemScreens::loyaltyFailure(Order::from($order), $title, $detail), ChatTopic::Alerts)) {
                $this->log($order->get_id(), 'no staff chat received the alert');
            }
        } catch (\Throwable $e) {
            $this->log($order->get_id(), sprintf('staff alert failed: %s', $e->getMessage()));
        }
    }

    private function mailAdmin(int $orderId, string $number, string $title, string $detail, string $editUrl): void
    {
        $subject = sprintf(__('%1$s: bestelling #%2$s', 'minomarkt'), $title, $number);

        $sent = AdminAlertMail::send(
            $subject,
            $title,
            [
                sprintf(__('%1$s bij bestelling #%2$s.', 'minomarkt'), $title, $number),
            ],
            $editUrl,
            __('Bestelling en puntensaldo controleren', 'minomarkt'),
            [new MailRow(__('Details:', 'minomarkt'), $detail)],
        );

        if (!$sent) {
            $this->log($orderId, 'admin e-mail was not sent');
        }
    }
}
