<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Emails;

use App\Order\OrderHook;
use App\ThirdParty\Account\ReorderLink;
use Automattic\WooCommerce\Enums\OrderStatus as WcOrderStatus;

final class PickupCancelledEmail extends AbstractCustomerOrderEmail
{
    private const UNPAID_FROM_STATUSES = [WcOrderStatus::PENDING, WcOrderStatus::FAILED, WcOrderStatus::ON_HOLD];

    private string $cancelledFrom = '';

    protected function emailId(): string
    {
        return 'mino_pickup_cancelled';
    }

    protected function emailTitle(): string
    {
        return __('Bestelling geannuleerd', 'minomarkt');
    }

    protected function emailDescription(): string
    {
        return __('Stuurt bericht naar de klant wanneer een afhaalbestelling wordt geannuleerd.', 'minomarkt');
    }

    /**
     * @return list<OrderHook>
     */
    protected function triggerHooks(): array
    {
        return [OrderHook::STATUS_CANCELLED];
    }

    protected function bindTriggers(): void
    {
        foreach ($this->triggerHooks() as $hook) {
            add_action($hook->notification(), [$this, 'triggerCancelled'], 10, 3);
        }
    }

    public function triggerCancelled(int $orderId, ?\WC_Order $order = null, mixed $transition = null): void
    {
        $from = is_array($transition) ? ($transition['from'] ?? '') : '';
        $this->cancelledFrom = is_string($from) ? $from : '';

        $this->trigger($orderId, $order);
    }

    public function get_default_subject(): string
    {
        if ($this->isUnpaid()) {
            return __('[{site_title}] Betaling niet gelukt, bestelling #{order_number} geannuleerd', 'minomarkt');
        }

        return __('[{site_title}] Bestelling #{order_number} geannuleerd', 'minomarkt');
    }

    public function get_default_heading(): string
    {
        if ($this->isUnpaid()) {
            return __('Je betaling is niet gelukt', 'minomarkt');
        }

        return __('Je bestelling is geannuleerd', 'minomarkt');
    }

    public function get_content_html(): string
    {
        $order = $this->object;
        if (!$order instanceof \WC_Order) {
            return '';
        }

        return $this->renderHtml('emails/customer-pickup-cancelled.twig', [
            'first_name'         => $order->get_billing_first_name(),
            'order_number'       => $this->placeholders['{order_number}'],
            'is_unpaid'          => $this->isUnpaid(),
            'reorder_url'        => ReorderLink::url($order),
            'order_details'      => $this->captureAction('woocommerce_email_order_details', $order, false),
            'additional_content' => $this->get_additional_content(),
        ]);
    }

    public function get_content_plain(): string
    {
        $order = $this->object;
        if (!$order instanceof \WC_Order) {
            return '';
        }

        $unpaid = $this->isUnpaid();

        $intro = sprintf(
            $unpaid
                ? esc_html__('Omdat de betaling niet is gelukt, hebben we bestelling %s geannuleerd. Er is niets afgeschreven.', 'minomarkt')
                : esc_html__('Je bestelling %s is geannuleerd. Heb je vragen? Neem dan contact met ons op.', 'minomarkt'),
            esc_html((string) $order->get_order_number()),
        );

        return $this->renderPlain($order, $intro, function (\WC_Order $order) use ($unpaid): void {
            do_action('woocommerce_email_order_details', $order, false, true, $this);
            if ($unpaid) {
                echo "\n----------\n\n";
                echo esc_html__('Bestel dit opnieuw:', 'minomarkt') . ' ' . esc_url(ReorderLink::url($order)) . "\n";
            }
        });
    }

    private function isUnpaid(): bool
    {
        return in_array($this->cancelledFrom, self::UNPAID_FROM_STATUSES, true);
    }
}
