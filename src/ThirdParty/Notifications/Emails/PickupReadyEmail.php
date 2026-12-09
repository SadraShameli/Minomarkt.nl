<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Emails;

use App\Order\OrderHook;
use App\ThirdParty\Account\ReorderLink;

final class PickupReadyEmail extends AbstractCustomerOrderEmail
{
    protected function emailId(): string
    {
        return 'mino_pickup_ready';
    }

    protected function emailTitle(): string
    {
        return __('Bestelling klaar voor afhalen', 'minomarkt');
    }

    protected function emailDescription(): string
    {
        return __('Stuurt bevestiging zodra de bestelling als klaar voor afhalen is gemarkeerd.', 'minomarkt');
    }

    /**
     * @return list<OrderHook>
     */
    protected function triggerHooks(): array
    {
        return [OrderHook::STATUS_READY_PICKUP];
    }

    public function get_default_subject(): string
    {
        return __('[{site_title}] Bestelling #{order_number} klaar om op te halen', 'minomarkt');
    }

    public function get_default_heading(): string
    {
        return __('Je bestelling staat klaar', 'minomarkt');
    }

    public function get_content_html(): string
    {
        $order = $this->object;
        if (!$order instanceof \WC_Order) {
            return '';
        }

        return $this->renderHtml('emails/customer-pickup-ready.twig', [
            'first_name'         => $order->get_billing_first_name(),
            'order_details'      => $this->captureAction('woocommerce_email_order_details', $order, false),
            'customer_details'   => $this->captureAction('woocommerce_email_customer_details', $order, false),
            'reorder_url'        => ReorderLink::url($order),
            'additional_content' => $this->get_additional_content(),
        ]);
    }

    public function get_content_plain(): string
    {
        $order = $this->object;
        if (!$order instanceof \WC_Order) {
            return '';
        }

        $intro = esc_html__('Goed nieuws — je bestelling staat klaar om opgehaald te worden. We zien je graag in de winkel.', 'minomarkt');

        return $this->renderPlain($order, $intro, function (\WC_Order $order): void {
            do_action('woocommerce_email_order_details', $order, false, true, $this);
            echo "\n----------\n\n";
            do_action('woocommerce_email_customer_details', $order, false, true, $this);
            echo "\n----------\n\n";
            echo esc_html__('Bestel dit opnieuw:', 'minomarkt') . ' ' . esc_url(ReorderLink::url($order)) . "\n";
        });
    }
}
