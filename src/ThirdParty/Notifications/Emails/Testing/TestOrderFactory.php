<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Emails\Testing;

use App\Core\Content\PostType;
use App\Order\OrderMeta;
use Automattic\WooCommerce\Enums\OrderStatus as WcOrderStatus;

final readonly class TestOrderFactory
{
    private const int SEARCHED_ORDERS = 200;

    private const int OPTION_SCORE = 3;

    private const int TAX_SCORE = 10;

    private const array ITEM_TYPES = ['line_item', 'fee', 'shipping', 'tax', 'coupon'];

    private const array UNPAID_STATUSES = [WcOrderStatus::PENDING, WcOrderStatus::FAILED, WcOrderStatus::ON_HOLD];

    private const string PICKUP_TIME = '18:30';

    private const string PICKUP_SLOT_LENGTH = '+15 minutes';

    private function __construct(
        private TestCustomer $customer,
        private \WC_Order $source,
        private ?\WC_Order $discountedSource,
    ) {
    }

    public static function create(TestCustomer $customer, ?\WC_Order $source): self
    {
        $orders = wc_get_orders(['type' => PostType::Order->value, 'limit' => self::SEARCHED_ORDERS, 'orderby' => 'date', 'order' => 'DESC']);
        $orders = array_values(array_filter(is_array($orders) ? $orders : [], static fn (mixed $order): bool => $order instanceof \WC_Order && $order->get_items() !== []));

        $source ??= self::fullest($orders);
        if ($source === null) {
            throw new \RuntimeException('There is no order with items to copy dishes from.');
        }

        return new self($customer, $source, self::fullest(array_values(array_filter($orders, static fn (\WC_Order $order): bool => $order->get_coupon_codes() !== []))));
    }

    public function order(string $status, bool $paid = true): TestOrder
    {
        return $this->build($this->source, $status, $paid);
    }

    public function discountedOrder(string $status): ?TestOrder
    {
        return $this->discountedSource !== null ? $this->build($this->discountedSource, $status, true) : null;
    }

    public function cashOrder(string $status): TestOrder
    {
        $order = $this->build($this->source, $status, false);
        $order->set_payment_method('cod');
        $order->set_payment_method_title(__('Contant betalen bij ophalen', 'minomarkt'));

        return $order;
    }

    public function refundedOrder(): TestOrder
    {
        $order = $this->order(WcOrderStatus::REFUNDED);
        $quantities = [];
        foreach ($order->get_items() as $id => $item) {
            $quantities[(int) $id] = $item->get_quantity();
        }
        $order->refund((float) $order->get_total(), '', $quantities);

        return $order;
    }

    public function partlyRefundedOrder(string $status): TestOrder
    {
        $order = $this->order($status);
        foreach ($order->get_items() as $id => $item) {
            $order->refund(
                round((float) $order->get_line_total($item, true) / max(1, $item->get_quantity()), 2),
                __('Was op', 'minomarkt'),
                [(int) $id => 1],
            );

            break;
        }

        return $order;
    }

    private function build(\WC_Order $source, string $status, bool $paid): TestOrder
    {
        $order = new TestOrder();
        $order->set_currency($source->get_currency());
        $order->set_prices_include_tax($source->get_prices_include_tax());
        foreach (self::ITEM_TYPES as $type) {
            $order->get_items($type);
            foreach ($source->get_items($type) as $item) {
                $order->add_item($item);
            }
        }

        $order->set_discount_total($source->get_discount_total());
        $order->set_discount_tax($source->get_discount_tax());
        $order->set_cart_tax((string) $source->get_cart_tax());
        $order->set_shipping_total($source->get_shipping_total());
        $order->set_shipping_tax($source->get_shipping_tax());
        $order->set_total((string) $source->get_total());

        $order->set_address($this->customer->billing, 'billing');
        $order->set_customer_id($this->customer->user->ID);
        $order->set_customer_note(__('Graag zonder ui en met extra saus. Alvast bedankt!', 'minomarkt'));
        $order->set_payment_method('mollie_wc_gateway_ideal');
        $order->set_payment_method_title('iDEAL');
        $order->set_transaction_id('tr_test');
        $order->set_date_created(time());
        $order->set_status($status);
        $order->set_date_paid($paid && !in_array($status, self::UNPAID_STATUSES, true) ? time() : null);

        $start = current_datetime()->modify(self::PICKUP_TIME);
        if ($start < current_datetime()) {
            $start = $start->modify('+1 day');
        }
        $order->update_meta_data(OrderMeta::PICKUP_SLOT_START->value, $start->format('Y-m-d H:i:s'));
        $order->update_meta_data(OrderMeta::PICKUP_SLOT_END->value, $start->modify(self::PICKUP_SLOT_LENGTH)->format('Y-m-d H:i:s'));
        $order->update_meta_data(OrderMeta::PICKUP_NOTES->value, __('Ik bel even als ik er ben.', 'minomarkt'));

        $identity = $this->customer->order ?? $source;
        $order->set_order_key($identity->get_order_key());
        $order->set_id($identity->get_id());

        return $order;
    }

    /**
     * @param list<\WC_Order> $orders
     */
    private static function fullest(array $orders): ?\WC_Order
    {
        $best = null;
        $bestScore = -1;
        foreach ($orders as $order) {
            $score = (float) $order->get_total_tax() > 0.0 ? self::TAX_SCORE : 0;
            foreach ($order->get_items() as $item) {
                $product = $item instanceof \WC_Order_Item_Product ? $item->get_product() : null;
                $score += self::OPTION_SCORE * count($item->get_formatted_meta_data()) + ($product instanceof \WC_Product && $product->get_image_id() ? 1 : 0);
            }
            if ($score > $bestScore) {
                $best = $order;
                $bestScore = $score;
            }
        }

        return $best;
    }
}
