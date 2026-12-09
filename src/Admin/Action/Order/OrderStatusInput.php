<?php

declare(strict_types=1);

namespace App\Admin\Action\Order;

use App\Admin\Action\AdminActionInput;
use App\Admin\Action\AdminActionKey;
use App\Admin\Action\InvalidAdminActionInput;
use App\Admin\Screen\OrderCardContext;
use App\Order\OrderTransition;

final readonly class OrderStatusInput implements AdminActionInput
{
    private const SEPARATOR = '.';

    public function __construct(
        public int $orderId,
        public OrderTransition $transition,
        public ?OrderCardContext $context = null,
    ) {
        if ($orderId <= 0) {
            throw InvalidAdminActionInput::forField(AdminActionKey::OrderStatusTransition, 'orderId');
        }

        if ($transition === OrderTransition::Cancel) {
            throw InvalidAdminActionInput::forField(AdminActionKey::OrderStatusTransition, 'transition');
        }
        if ($context !== null && $context->orderId !== $orderId) {
            throw InvalidAdminActionInput::forField(AdminActionKey::OrderStatusTransition, 'context');
        }
    }

    public static function fromArgument(string $argument): self
    {
        [$orderId, $transition, $context] = array_pad(explode(self::SEPARATOR, $argument, 3), 3, '');

        return self::from($orderId, $transition, $context);
    }

    /**
     * @param array<string, mixed> $data
     */
    public static function fromArray(array $data): self
    {
        $orderId = $data['orderId'] ?? null;
        $transition = $data['transition'] ?? null;

        $context = $data['context'] ?? '';

        return self::from(is_int($orderId) ? (string) $orderId : '', is_string($transition) ? $transition : '', is_string($context) ? $context : '');
    }

    public function argument(): string
    {
        $base = $this->orderId . self::SEPARATOR . $this->transition->value;

        return $this->context?->back !== null ? $base . self::SEPARATOR . $this->context->argument() : $base;
    }

    /**
     * @return array{orderId: int, transition: string, context: string}
     */
    public function jsonSerialize(): array
    {
        return ['orderId' => $this->orderId, 'transition' => $this->transition->value, 'context' => $this->context?->argument() ?? ''];
    }

    private static function from(string $orderId, string $transition, string $context): self
    {
        $parsed = OrderTransition::tryFrom($transition);
        if (!ctype_digit($orderId) || $parsed === null) {
            throw InvalidAdminActionInput::forField(AdminActionKey::OrderStatusTransition, $parsed === null ? 'transition' : 'orderId');
        }

        return new self((int) $orderId, $parsed, $context !== '' ? OrderCardContext::fromArgument($context) : null);
    }
}
