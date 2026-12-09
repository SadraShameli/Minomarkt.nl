<?php

declare(strict_types=1);

namespace App\Admin\Action\Print;

use App\Admin\Action\AdminActionInput;
use App\Admin\Action\AdminActionKey;
use App\Admin\Action\InvalidAdminActionInput;

final readonly class PrintRequeueInput implements AdminActionInput
{
    private const NUMBER_PREFIX = '#';

    public function __construct(public int $orderId)
    {
        if ($orderId <= 0) {
            throw InvalidAdminActionInput::forField(AdminActionKey::PrintRequeue, 'orderId', __('Vul het bestelnummer in van de bon die je opnieuw wilt afdrukken', 'minomarkt'));
        }
    }

    public static function fromArgument(string $argument): self
    {
        $number = ltrim(trim($argument), self::NUMBER_PREFIX);
        if (!ctype_digit($number)) {
            throw InvalidAdminActionInput::forField(AdminActionKey::PrintRequeue, 'orderId', __('Vul het bestelnummer in van de bon die je opnieuw wilt afdrukken', 'minomarkt'));
        }

        return new self((int) $number);
    }

    /**
     * @param array<string, mixed> $data
     */
    public static function fromArray(array $data): self
    {
        $orderId = $data['orderId'] ?? null;
        if (!is_int($orderId)) {
            throw InvalidAdminActionInput::forField(AdminActionKey::PrintRequeue, 'orderId');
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
