<?php

declare(strict_types=1);

namespace App\ThirdParty\Account\View;

use App\Helpers\CouponView;
use App\Helpers\FeeView;
use App\Helpers\OrderProgress;
use App\Helpers\PickupMoment;
use App\Helpers\TaxDisplay;
use App\Order\Order;
use App\ThirdParty\Account\ReorderLink;
use App\ThirdParty\Checkout\OrderPayGuard;
use App\ThirdParty\Loyalty\PendingPoints;
use App\ThirdParty\Woo\DepositFee;

final readonly class OrderDetailView
{
    /**
     * @param list<OrderLineView> $lines
     * @param array<int, CouponView> $coupons
     * @param array<int, FeeView> $fees
     */
    public function __construct(
        public ?OrderProgress $progress,
        public ?PickupMoment $pickup,
        public array $lines,
        public string $subtotalHtml,
        public array $coupons,
        public array $fees,
        public string $depositHtml,
        public string $totalHtml,
        public string $refundedHtml,
        public int $pendingPoints,
        public int $earnedPoints,
        public string $collectorName,
        public string $collectorPhone,
        public string $note,
        public string $reorderUrl,
        public string $payUrl,
    ) {
    }

    public static function fromOrder(\WC_Order $order): self
    {
        $wrapped = Order::from($order);
        $currency = ['currency' => $order->get_currency()];
        $coupons = CouponView::fromOrder($order);
        $fees = FeeView::fromOrder($order);
        $deposit = DepositFee::orderIncludedTotal($order);
        $refunded = (float) $order->get_total_refunded();

        $lines = [];
        $subtotal = 0.0;
        foreach ($order->get_items() as $item) {
            if ($item instanceof \WC_Order_Item_Product) {
                $lines[] = OrderLineView::fromItem($order, $item);
                $subtotal += (float) $order->get_line_subtotal($item, TaxDisplay::ordersIncludeTax(), false);
            }
        }

        return new self(
            progress: OrderProgress::of($order),
            pickup: PickupMoment::of($order),
            lines: $lines,
            subtotalHtml: $coupons !== [] || $fees !== [] ? (string) wc_price($subtotal, $currency) : '',
            coupons: $coupons,
            fees: $fees,
            depositHtml: $deposit > 0 ? (string) wc_price($deposit, $currency) : '',
            totalHtml: (string) wc_price($wrapped->total(), $currency),
            refundedHtml: $refunded > 0 ? (string) wc_price(-$refunded, $currency) : '',
            pendingPoints: PendingPoints::forOrder($order),
            earnedPoints: PendingPoints::earnedFor($order),
            collectorName: $wrapped->collectorName(),
            collectorPhone: $wrapped->collectorPhone(),
            note: $wrapped->customerNote(),
            reorderUrl: ReorderLink::url($order),
            payUrl: OrderPayGuard::canPayAgain($order) ? (string) $order->get_checkout_payment_url() : '',
        );
    }
}
