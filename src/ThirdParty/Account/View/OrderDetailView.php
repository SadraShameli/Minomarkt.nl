<?php

declare(strict_types=1);

namespace App\ThirdParty\Account\View;

use App\Helpers\CouponView;
use App\Helpers\CustomerOrderStatus;
use App\Helpers\FeeView;
use App\Helpers\OrderAmounts;
use App\Helpers\OrderProgress;
use App\Helpers\PickupMoment;
use App\Order\Order;
use App\ThirdParty\Account\ReorderLink;
use App\ThirdParty\Woo\DepositFee;

final readonly class OrderDetailView
{
    /**
     * @param list<OrderLineView> $lines
     * @param array<int, CouponView> $coupons
     * @param array<int, FeeView> $fees
     * @param list<array{label: string, amount: string}> $taxLines
     * @param list<string> $points
     */
    public function __construct(
        public CustomerOrderStatus $status,
        public ?OrderProgress $progress,
        public ?PickupMoment $pickup,
        public array $lines,
        public string $subtotalHtml,
        public array $coupons,
        public array $fees,
        public string $depositHtml,
        public array $taxLines,
        public string $totalHtml,
        public string $refundedHtml,
        public array $points,
        public string $collectorName,
        public string $collectorPhone,
        public string $note,
        public string $reorderUrl,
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

        return new self(
            status: CustomerOrderStatus::of($order),
            progress: OrderProgress::of($order),
            pickup: PickupMoment::of($order),
            lines: OrderLineView::listOf($order),
            subtotalHtml: $coupons !== [] || $fees !== [] ? (string) wc_price(OrderAmounts::subtotalOf($order), $currency) : '',
            coupons: $coupons,
            fees: $fees,
            depositHtml: $deposit > 0 ? (string) wc_price($deposit, $currency) : '',
            taxLines: OrderAmounts::taxLinesOf($order),
            totalHtml: (string) wc_price($wrapped->total(), $currency),
            refundedHtml: $refunded > 0 ? (string) wc_price(-$refunded, $currency) : '',
            points: OrderPointsView::sentencesOf($order),
            collectorName: $wrapped->collectorName(),
            collectorPhone: $wrapped->collectorPhone(),
            note: $wrapped->customerNote(),
            reorderUrl: ReorderLink::url($order),
        );
    }
}
