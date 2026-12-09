<?php

declare(strict_types=1);

namespace App\Admin\Action\Order;

use App\Admin\Action\AdminActionInput;
use App\Admin\Action\AdminActionKey;
use App\Admin\Action\InvalidAdminActionInput;

final readonly class OrderCancelInput implements AdminActionInput
{
    public function __construct(public int $orderId)
    {
        if ($orderId <= 0) {
            throw InvalidAdminActionInput::forField(AdminActionKey::OrderCancel, 'orderId');
        }
    }

    public static function fromArgument(string $argument): self
    {
        if (!ctype_digit($argument)) {
            throw InvalidAdminActionInput::forField(AdminActionKey::OrderCancel, 'orderId');
        }

        return new self((int) $argument);
    }

    /**
     * @param array<string, mixed> $data
     */
    public static function fromArray(array $data): self
    {
        $orderId = $data['orderId'] ?? null;
        if (!is_int($orderId)) {
            throw InvalidAdminActionInput::forField(AdminActionKey::OrderCancel, 'orderId');
        }

        return new self($orderId);
    }

    public function argument(): string
    {
        return (string) $this->orderId;
    }

    /**
     * @return array{orderId: int}
     */
    public function jsonSerialize(): array
    {
        return ['orderId' => $this->orderId];
    }
}
