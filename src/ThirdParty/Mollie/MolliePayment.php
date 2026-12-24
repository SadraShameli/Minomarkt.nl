<?php

declare(strict_types=1);

namespace App\ThirdParty\Mollie;

final readonly class MolliePayment
{
    private const string PAID = 'paid';

    private function __construct(
        public string $id,
        public int $orderId,
        public float $amount,
        public string $currency,
        private string $status,
        private float $refunded,
    ) {
    }

    /**
     * @param array<mixed> $data
     */
    public static function fromResponse(array $data): ?self
    {
        $id = $data['id'] ?? null;
        $status = $data['status'] ?? null;
        $metadata = $data['metadata'] ?? null;
        $orderId = is_array($metadata) ? ($metadata['order_id'] ?? null) : null;
        if (!is_string($id) || !is_string($status) || !is_numeric($orderId)) {
            return null;
        }
        $currency = is_array($data['amount'] ?? null) ? ($data['amount']['currency'] ?? '') : '';

        return new self(
            id: $id,
            orderId: (int) $orderId,
            amount: self::value($data['amount'] ?? null),
            currency: is_string($currency) ? $currency : '',
            status: $status,
            refunded: self::value($data['amountRefunded'] ?? null),
        );
    }

    public function isPaid(): bool
    {
        return $this->status === self::PAID && $this->refunded <= 0.0;
    }

    public function covers(\WC_Order $order): bool
    {
        $decimals = wc_get_price_decimals();

        return $this->currency === $order->get_currency()
            && wc_format_decimal($this->amount, $decimals) === wc_format_decimal($order->get_total(), $decimals);
    }

    private static function value(mixed $amount): float
    {
        $value = is_array($amount) ? ($amount['value'] ?? null) : null;

        return is_numeric($value) ? (float) $value : 0.0;
    }
}
