<?php

declare(strict_types=1);

namespace App\ThirdParty\Account\Sections;

use App\Helpers\CouponView;
use App\Helpers\FeeView;
use App\Helpers\TaxDisplay;
use App\Order\Order;
use App\Order\OrderStatus;
use App\ThirdParty\Account\AbstractAccountSection;
use App\ThirdParty\Account\ReorderLink;
use App\ThirdParty\Account\View\SectionHeading;
use App\ThirdParty\Checkout\OrderPayGuard;
use App\ThirdParty\Checkout\OrderStatuses;
use App\ThirdParty\Loyalty\PendingPoints;
use App\ThirdParty\Woo\DepositFee;
use App\ThirdParty\Woo\ProductOptions\OptionAttributes;

final class OrderDetailSection extends AbstractAccountSection
{
    public const SLUG = 'bestelgegevens';

    public function slug(): string
    {
        return self::SLUG;
    }

    public function label(): string
    {
        return __('Bestelgegevens', 'minomarkt');
    }

    public function icon(): string
    {
        return 'article';
    }

    public function priority(): int
    {
        return 25;
    }

    public function visibleInNav(): bool
    {
        return false;
    }

    public function navParentSlug(): string
    {
        return OrdersSection::SLUG;
    }

    public function wcEndpoint(): string
    {
        return 'view-order';
    }

    public function render(string $subpath): string
    {
        $orderId = (int) trim($subpath, '/');
        $context = $this->buildContext($orderId);
        $order = $context['order'];

        $heading = is_array($order)
            ? new SectionHeading(
                (string) $order['statusLabel'],
                (string) $order['dateCreated'],
                sprintf(
                    /* translators: %s: order number */
                    __('Bestelling #%s', 'minomarkt'),
                    (string) $order['number'],
                ),
            )
            : new SectionHeading(
                __('Mijn bestellingen', 'minomarkt'),
                __('Bekijk en volg de status van je bestellingen.', 'minomarkt'),
            );

        return $this->view('woocommerce/myaccount/order-tracking.twig', $context, $heading);
    }

    public static function urlFor(int $orderId): string
    {
        $root = trailingslashit((string) wc_get_page_permalink('myaccount'));

        return $root . self::SLUG . '/' . $orderId . '/';
    }

    /**
     * @return array<string, mixed>
     */
    private function buildContext(int $orderId): array
    {
        $emptyContext = [
            'order' => null,
            'orders' => [],
            'timeline' => OrderStatuses::customerTimeline(),
            'emptyMessage' => __('Selecteer een bestelling om de status te volgen.', 'minomarkt'),
        ];

        if ($orderId === 0) {
            return $emptyContext;
        }

        $order = wc_get_order($orderId);
        if (!$order instanceof \WC_Order || (int) $order->get_customer_id() !== get_current_user_id()) {
            return array_merge($emptyContext, [
                'emptyMessage' => __('Bestelling niet gevonden.', 'minomarkt'),
            ]);
        }

        $deposit = DepositFee::orderIncludedTotal($order);
        $discount = $order->get_total_discount(!TaxDisplay::ordersIncludeTax());

        return [
            'order' => [
                'id' => $order->get_id(),
                'number' => $order->get_order_number(),
                'statusKey' => 'wc-' . $order->get_status(),
                'statusLabel' => wc_get_order_status_name($order->get_status()),
                'dateCreated' => (string) wp_date('j F Y · H:i', (int) $order->get_date_created()?->getTimestamp()),
                'totalHtml' => $order->get_formatted_order_total(),
                'pickupSlot' => $this->formatSlot($order),
                'collectorName' => Order::from($order)->collectorName(),
                'collectorPhone' => Order::from($order)->collectorPhone(),
                'pickupNotes' => Order::from($order)->customerNote(),
                'coupons' => $this->orderCoupons($order),
                'fees' => array_map(static fn (FeeView $f): array => $f->toArray(), FeeView::fromOrder($order)),
                'depositIncludedHtml' => $deposit > 0 ? wc_price($deposit) : '',
                'discountHtml' => $discount > 0 ? wc_price(-$discount) : '',
                'items' => $this->orderItems($order),
                'reorderUrl' => ReorderLink::url($order),
                'payUrl' => OrderPayGuard::canPayAgain($order) ? $order->get_checkout_payment_url() : '',
                'pendingPoints' => PendingPoints::forOrder($order),
                'earnedPoints' => PendingPoints::earnedFor($order),
            ],
            'orders' => [],
            'timeline' => $this->buildTimeline($order),
        ];
    }

    /**
     * @return array<int, array{key: string, label: string, isActive: bool, isComplete: bool, date: string}>
     */
    private function buildTimeline(\WC_Order $order): array
    {
        $statuses = OrderStatuses::customerTimeline();
        $orderStatus = 'wc-' . $order->get_status();
        $orderedKeys = array_keys($statuses);
        $currentIndex = array_search($orderStatus, $orderedKeys, true);

        $timeline = [];
        foreach ($orderedKeys as $index => $key) {
            $isComplete = $currentIndex !== false && $index < (int) $currentIndex;
            $isActive = $currentIndex !== false && $index === (int) $currentIndex;
            $date = '';

            if ($key === OrderStatus::RECEIVED->wcKey()) {
                $created = $order->get_date_created();
                $date = $created ? (string) wp_date('j F · H:i', $created->getTimestamp()) : '';
            }

            $timeline[] = [
                'key' => $key,
                'label' => $statuses[$key],
                'isActive' => $isActive,
                'isComplete' => $isComplete,
                'date' => $date,
            ];
        }

        return $timeline;
    }

    /**
     * @return array<int, array{code: string, label: string, discountHtml: string}>
     */
    private function orderCoupons(\WC_Order $order): array
    {
        return array_map(static fn (CouponView $c): array => $c->toArray(), CouponView::fromOrder($order));
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    private function orderItems(\WC_Order $order): array
    {
        $includeTax = TaxDisplay::ordersIncludeTax();
        $items = [];
        foreach ($order->get_items() as $item) {
            if (!$item instanceof \WC_Order_Item_Product) {
                continue;
            }

            $product = $item->get_product();
            $imageId = $product instanceof \WC_Product ? (int) $product->get_image_id() : 0;
            $imageUrl = $imageId > 0
                ? (string) wp_get_attachment_image_url($imageId, 'medium')
                : (string) wc_placeholder_img_src('medium');

            $qty = (int) $item->get_quantity();
            $subtotal = (float) $order->get_line_subtotal($item, $includeTax, false);
            $unitPrice = $qty > 0 ? $subtotal / $qty : 0.0;

            $items[] = [
                'name' => (string) $item->get_name(),
                'image' => $imageUrl,
                'permalink' => $product instanceof \WC_Product && $product->is_visible()
                    ? (string) $product->get_permalink()
                    : '',
                'qty' => $qty,
                'unitPriceHtml' => wc_price($unitPrice),
                'lineSubtotalHtml' => wc_price($subtotal),
                'totalHtml' => wc_price((float) $order->get_line_total($item, $includeTax, false)),
                'attributes' => $this->buildOrderItemAttributes($item),
            ];
        }

        return $items;
    }

    /**
     * @return array<int, array{label: string, value: string, deltaHtml: string}>
     */
    private function buildOrderItemAttributes(\WC_Order_Item_Product $item): array
    {
        return OptionAttributes::fromFormattedMeta($item);
    }

    private function formatSlot(\WC_Order $order): string
    {
        return Order::from($order)->slotLabel();
    }
}
