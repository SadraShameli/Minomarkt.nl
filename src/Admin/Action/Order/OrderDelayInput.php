<?php

declare(strict_types=1);

namespace App\Admin\Action\Order;

use App\Admin\Action\AdminActionInput;
use App\Admin\Action\AdminActionKey;
use App\Admin\Action\InvalidAdminActionInput;
use App\Order\Order;
use App\Order\OrderStatus;

final readonly class OrderDelayInput implements AdminActionInput
{
    private const SEPARATOR = '.';

    public function __construct(
        public int $orderId,
        public int $slotStart,
    ) {
        if ($orderId <= 0) {
            throw InvalidAdminActionInput::forField(AdminActionKey::OrderDelay, 'orderId');
        }

        if ($slotStart < 0) {
            throw InvalidAdminActionInput::forField(AdminActionKey::OrderDelay, 'slotStart');
        }
    }

    public static function forOrder(Order $order): ?self
    {
        $start = $order->slotStart();
        if ($start === null || $order->slotEnd() === null || !in_array($order->orderStatus(), [OrderStatus::RECEIVED, OrderStatus::PREPARING], true)) {
            return null;
        }

        return new self($order->id(), $start->getTimestamp());
    }

    public static function fromArgument(string $argument): self
    {
        [$orderId, $slotStart] = array_pad(explode(self::SEPARATOR, $argument, 2), 2, '');
        if (!ctype_digit($orderId) || !ctype_digit($slotStart)) {
            throw InvalidAdminActionInput::forField(AdminActionKey::OrderDelay, 'argument');
        }

        return new self((int) $orderId, (int) $slotStart);
    }

    /**
     * @param array<string, mixed> $data
     */
    public static function fromArray(array $data): self
    {
        $orderId = $data['orderId'] ?? null;
        $slotStart = $data['slotStart'] ?? null;
        if (!is_int($orderId) || !is_int($slotStart)) {
            throw InvalidAdminActionInput::forField(AdminActionKey::OrderDelay, 'input');
        }

        return new self($orderId, $slotStart);
    }

    public function argument(): string
    {
        return $this->orderId . self::SEPARATOR . $this->slotStart;
    }

    /**
     * @return array{orderId: int, slotStart: int}
     */
    public function jsonSerialize(): array
    {
        return ['orderId' => $this->orderId, 'slotStart' => $this->slotStart];
    }
}
