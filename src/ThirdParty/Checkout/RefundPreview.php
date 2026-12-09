<?php

declare(strict_types=1);

namespace App\ThirdParty\Checkout;

use App\Admin\Screen\PlainText;
use App\Order\Order;

final readonly class RefundPreview
{
    private function __construct(
        public bool $paid,
        public float $amount,
        public string $currency,
        public string $method,
    ) {
    }

    public static function for(\WC_Order $order): self
    {
        return new self(
            paid: Order::from($order)->isPaid(),
            amount: max(0.0, (float) $order->get_remaining_refund_amount()),
            currency: (string) $order->get_currency(),
            method: PlainText::fromHtml((string) $order->get_payment_method_title()),
        );
    }

    public function isRefundable(): bool
    {
        return $this->paid && $this->amount > 0;
    }

    public function amountLabel(): string
    {
        return PlainText::price($this->amount, $this->currency);
    }

    public function methodLabel(): string
    {
        return $this->method !== '' ? $this->method : __('de oorspronkelijke betaalmethode', 'minomarkt');
    }
}
