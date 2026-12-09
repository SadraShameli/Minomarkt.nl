<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Chat;

final readonly class ChatNotifierOutcome
{
    /**
     * @param list<ChatDeliveryResult> $deliveries
     */
    private function __construct(
        public bool $anyDelivered,
        public array $deliveries,
    ) {
    }

    /**
     * @param list<ChatDeliveryResult> $deliveries
     */
    public static function from(array $deliveries): self
    {
        $delivered = array_filter($deliveries, static fn (ChatDeliveryResult $result): bool => $result->success);

        return new self($delivered !== [], $deliveries);
    }

    public function failures(): int
    {
        return count($this->deliveries) - count(array_filter($this->deliveries, static fn (ChatDeliveryResult $result): bool => $result->success));
    }
}
