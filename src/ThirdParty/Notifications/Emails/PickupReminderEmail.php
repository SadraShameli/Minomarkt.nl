<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Emails;

use App\Order\Order;
use App\Order\OrderStatus;

final class PickupReminderEmail extends AbstractCustomerOrderEmail
{
    protected function emailId(): string
    {
        return 'mino_pickup_reminder';
    }

    protected function emailTitle(): string
    {
        return __('Herinnering afhaalbestelling', 'minomarkt');
    }

    protected function emailDescription(): string
    {
        return __('Herinneringsmail enkele uren voor het afhaalmoment.', 'minomarkt');
    }

    /**
     * @return array<string, string>
     */
    protected function defaultPlaceholders(): array
    {
        return ['{order_number}' => '', '{pickup_slot}' => ''];
    }

    protected function bindTriggers(): void
    {
    }

    protected function shouldSend(\WC_Order $order): bool
    {
        return in_array($order->get_status(), OrderStatus::activeValues(), true);
    }

    protected function prepare(\WC_Order $order): void
    {
        parent::prepare($order);
        $this->placeholders['{pickup_slot}'] = Order::from($order)->slotShortLabel();
    }

    public function get_default_subject(): string
    {
        return __('[{site_title}] Vandaag {pickup_slot} → bestelling #{order_number} ophalen', 'minomarkt');
    }

    public function get_default_heading(): string
    {
        return __('Herinnering: je afhaalmoment', 'minomarkt');
    }

    public function get_content_html(): string
    {
        $order = $this->object;
        if (!$order instanceof \WC_Order) {
            return '';
        }

        return $this->renderHtml('emails/customer-pickup-reminder.twig', [
            'first_name'         => $order->get_billing_first_name(),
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

        $intro = esc_html__('Een korte herinnering aan je afhaalmoment van vandaag. We laten het je weten zodra je bestelling klaarstaat.', 'minomarkt');

        return $this->renderPlain($order, $intro, function (\WC_Order $order): void {
            do_action('woocommerce_email_order_details', $order, false, true, $this);
        });
    }
}
