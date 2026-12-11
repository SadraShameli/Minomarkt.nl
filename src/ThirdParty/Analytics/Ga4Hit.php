<?php

declare(strict_types=1);

namespace App\ThirdParty\Analytics;

final readonly class Ga4Hit
{
    private const int MIN_ENGAGEMENT_MSEC = 1;

    public function __construct(
        public Ga4Event $event,
        public string $clientId,
        public string $sessionId,
        public string $transactionId,
        public string $currency,
        public float $value,
        public string $paymentType,
        public Ga4Items $items,
    ) {
    }

    /**
     * @return array<string, mixed>
     */
    public function body(): array
    {
        $params = [
            'transaction_id' => $this->transactionId,
            'currency' => $this->currency,
            'value' => $this->value,
            'payment_type' => $this->paymentType,
            'items' => $this->items->toArray(),
            'engagement_time_msec' => self::MIN_ENGAGEMENT_MSEC,
        ];

        if ($this->sessionId !== '') {
            $params['session_id'] = $this->sessionId;
        }

        return [
            'client_id' => $this->clientId,
            'events' => [['name' => $this->event->value, 'params' => $params]],
        ];
    }
}
