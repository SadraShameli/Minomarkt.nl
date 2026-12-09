<?php

declare(strict_types=1);

namespace App\Admin\Action\Order;

use App\Admin\Action\AdminActionInput;
use App\Admin\Action\AdminActionKey;
use App\Admin\Action\InvalidAdminActionInput;

final readonly class PickupAllInput implements AdminActionInput
{
    private const SEPARATOR = '.';

    /**
     * @param list<int> $orderIds
     */
    public function __construct(public array $orderIds)
    {
        foreach ($orderIds as $orderId) {
            if ($orderId <= 0) {
                throw InvalidAdminActionInput::forField(AdminActionKey::PickupAllConfirm, 'orderIds');
            }
        }
    }

    public static function fromArgument(string $argument): self
    {
        if ($argument === '') {
            return new self([]);
        }

        $ids = [];
        foreach (explode(self::SEPARATOR, $argument) as $part) {
            if (!ctype_digit($part) || (int) $part <= 0) {
                throw InvalidAdminActionInput::forField(AdminActionKey::PickupAllConfirm, 'orderIds');
            }
            $ids[(int) $part] = true;
        }

        return new self(array_keys($ids));
    }

    public function argument(): string
    {
        return implode(self::SEPARATOR, $this->orderIds);
    }

    /**
     * @param array<string, mixed> $data
     */
    public static function fromArray(array $data): self
    {
        $raw = $data['orderIds'] ?? null;
        if (!is_array($raw)) {
            throw InvalidAdminActionInput::forField(AdminActionKey::PickupAllConfirm, 'orderIds');
        }

        $orderIds = [];
        foreach ($raw as $orderId) {
            if (!is_int($orderId)) {
                throw InvalidAdminActionInput::forField(AdminActionKey::PickupAllConfirm, 'orderIds');
            }
            $orderIds[] = $orderId;
        }

        return new self($orderIds);
    }

    /**
     * @return array{orderIds: list<int>}
     */
    public function jsonSerialize(): array
    {
        return ['orderIds' => $this->orderIds];
    }
}
