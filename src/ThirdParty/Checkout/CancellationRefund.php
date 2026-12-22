<?php

declare(strict_types=1);

namespace App\ThirdParty\Checkout;

use App\Core\Bootable;
use App\Order\OrderHook;
use App\ThirdParty\Notifications\Emails\AdminAlertMail;
use App\ThirdParty\Notifications\Emails\Reading\MailRow;

final class CancellationRefund implements Bootable
{
    private const REFUNDED_META = '_mino_auto_refunded';

    public function boot(): void
    {
        add_action(OrderHook::STATUS_CANCELLED->value, [$this, 'refund'], 20, 2);
    }

    public function refund(int $orderId, ?\WC_Order $order = null): void
    {
        $order = $order instanceof \WC_Order ? $order : wc_get_order($orderId);
        if (!$order instanceof \WC_Order) {
            return;
        }

        if (self::wasAutoRefunded($order)) {
            return;
        }

        $preview = RefundPreview::for($order);
        if (!$preview->isRefundable()) {
            return;
        }

        $remaining = $preview->amount;

        $order->update_meta_data(self::REFUNDED_META, '1');
        $order->save();

        $refund = wc_create_refund([
            'order_id' => $orderId,
            'amount' => $remaining,
            'reason' => __('Bestelling geannuleerd', 'minomarkt'),
            'refund_payment' => true,
            'restock_items' => false,
        ]);

        if (is_wp_error($refund)) {
            $order->delete_meta_data(self::REFUNDED_META);
            $order->add_order_note(
                sprintf(
                    /* translators: %s: error message */
                    __('Automatische terugbetaling mislukt: %s — controleer handmatig.', 'minomarkt'),
                    $refund->get_error_message(),
                ),
            );
            $order->save();

            $this->escalate($order, $remaining, $refund->get_error_message());

            return;
        }

        $order->add_order_note(
            sprintf(
                /* translators: %s: refunded amount */
                __('Automatisch terugbetaald: %s.', 'minomarkt'),
                wp_strip_all_tags((string) wc_price($remaining)),
            ),
        );
    }

    public static function wasAutoRefunded(\WC_Order $order): bool
    {
        return $order->get_meta(self::REFUNDED_META) === '1';
    }

    private function escalate(\WC_Order $order, float $amount, string $error): void
    {
        try {
            $number = (string) $order->get_order_number();
            $amountText = trim(html_entity_decode(
                wp_strip_all_tags((string) wc_price($amount, ['currency' => $order->get_currency()])),
                ENT_QUOTES | ENT_HTML5,
                'UTF-8',
            ));
            $editUrl = $order->get_edit_order_url();

            $this->mailAdmin($number, $amountText, $error, $editUrl);
            do_action(OrderHook::REFUND_FAILED->value, $order->get_id(), $amount, $error);
        } catch (\Throwable $e) {
            error_log(sprintf('[Mino refund failure] order=%d: escalation failed: %s', $order->get_id(), $e->getMessage()));
        }
    }

    private function mailAdmin(string $number, string $amount, string $error, string $editUrl): void
    {
        $subject = sprintf(
            __('Terugbetaling mislukt: bestelling #%1$s (%2$s)', 'minomarkt'),
            $number,
            trim(str_replace(["\r", "\n"], ' ', $error)),
        );

        $sent = AdminAlertMail::send(
            $subject,
            __('Terugbetaling mislukt', 'minomarkt'),
            [
                sprintf(__('De automatische terugbetaling van geannuleerde bestelling #%s is mislukt.', 'minomarkt'), $number),
            ],
            $editUrl,
            __('Bestelling bekijken en handmatig terugbetalen', 'minomarkt'),
            [
                new MailRow(__('Bedrag:', 'minomarkt'), $amount),
                new MailRow(__('Fout:', 'minomarkt'), $error),
            ],
        );

        if (!$sent) {
            error_log(sprintf('[Mino refund failure] order=%s: admin e-mail was not sent', $number));
        }
    }
}
