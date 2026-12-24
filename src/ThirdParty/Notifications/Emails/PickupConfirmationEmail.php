<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Emails;

use App\Order\Order;
use App\Order\OrderHook;
use App\Shop\ShopFacts;
use App\ThirdParty\Pickup\MissedPickupMoment;

final class PickupConfirmationEmail extends AbstractCustomerOrderEmail
{
    protected function emailId(): string
    {
        return 'mino_pickup_confirmation';
    }

    protected function emailTitle(): string
    {
        return __('Bevestiging afhaalbestelling', 'minomarkt');
    }

    protected function emailDescription(): string
    {
        return __('Stuurt bevestiging direct na de bestelling, inclusief afhaalmoment.', 'minomarkt');
    }

    /**
     * @return array<string, string>
     */
    protected function defaultPlaceholders(): array
    {
        return [
            '{order_number}' => '',
            '{pickup_slot}' => '',
        ];
    }

    /**
     * @return list<OrderHook>
     */
    protected function triggerHooks(): array
    {
        return OrderHook::processingTransitions();
    }

    public function get_default_subject(): string
    {
        return __('[{site_title}] Bestelling #{order_number} ontvangen, klaar op {pickup_slot}', 'minomarkt');
    }

    public function get_subject(): string
    {
        return $this->object instanceof \WC_Order && MissedPickupMoment::isOf($this->object)
            ? $this->format_string(__('[{site_title}] Bestelling #{order_number} betaald, bel ons voor een nieuw afhaalmoment', 'minomarkt'))
            : parent::get_subject();
    }

    public function get_default_heading(): string
    {
        return __('Bedankt voor je bestelling', 'minomarkt');
    }

    protected function prepare(\WC_Order $order): void
    {
        parent::prepare($order);
        $this->placeholders['{pickup_slot}'] = $this->formatSlot($order);
    }

    public function get_content_html(): string
    {
        $order = $this->object;
        if (!$order instanceof \WC_Order) {
            return '';
        }

        return $this->renderHtml('emails/customer-pickup-confirmation.twig', [
            'first_name'         => $order->get_billing_first_name(),
            'missed_moment'      => MissedPickupMoment::isOf($order) ? MissedPickupMoment::message() : '',
            'order_details'      => $this->captureAction('woocommerce_email_order_details', $order, false),
            'order_meta'         => $this->captureAction('woocommerce_email_order_meta', $order, false),
            'customer_details'   => $this->captureAction('woocommerce_email_customer_details', $order, false),
            'additional_content' => $this->get_additional_content(),
        ]);
    }

    public function get_content_plain(): string
    {
        $order = $this->object;
        if (!$order instanceof \WC_Order) {
            return '';
        }

        $intro = esc_html(MissedPickupMoment::isOf($order)
            ? MissedPickupMoment::message()
            : sprintf(__('Bedankt voor je bestelling bij %s. We hebben deze ontvangen en gaan ermee aan de slag.', 'minomarkt'), ShopFacts::name()));

        return $this->renderPlain($order, $intro, function (\WC_Order $order): void {
            do_action('woocommerce_email_order_details', $order, false, true, $this);
            echo "\n----------\n\n";
            do_action('woocommerce_email_order_meta', $order, false, true, $this);
            echo "\n----------\n\n";
            do_action('woocommerce_email_customer_details', $order, false, true, $this);
        });
    }

    private function formatSlot(\WC_Order $order): string
    {
        $label = Order::from($order)->slotLabel();

        return $label !== '' ? $label : __('Nog niet ingepland', 'minomarkt');
    }
}
