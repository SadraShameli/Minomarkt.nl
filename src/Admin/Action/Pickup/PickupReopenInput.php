<?php

declare(strict_types=1);

namespace App\Admin\Action\Pickup;

use App\Admin\Action\AdminActionInput;
use App\Admin\Action\AdminActionKey;
use App\Admin\Action\InvalidAdminActionInput;
use App\Order\PickupClosure;

final readonly class PickupReopenInput implements AdminActionInput
{
    public function __construct(
        public \DateTimeImmutable $date,
        public int $postId,
    ) {
        if ($postId <= 0) {
            throw InvalidAdminActionInput::forField(AdminActionKey::PickupReopen, 'closure');
        }
    }

    public static function fromArgument(string $argument): self
    {
        [$date, $postId] = array_pad(explode('.', $argument, 2), 2, '');

        return self::fromArray(['date' => $date, 'postId' => ctype_digit($postId) ? (int) $postId : 0]);
    }

    /** @param array<string, mixed> $data */
    public static function fromArray(array $data): self
    {
        $date = $data['date'] ?? null;
        $postId = $data['postId'] ?? null;
        $parsed = is_string($date) ? \DateTimeImmutable::createFromFormat('!' . PickupClosure::DATE_FORMAT, $date, wp_timezone()) : false;
        if (!$parsed instanceof \DateTimeImmutable || $parsed->format(PickupClosure::DATE_FORMAT) !== $date || !is_int($postId)) {
            throw InvalidAdminActionInput::forField(AdminActionKey::PickupReopen, 'closure');
        }

        return new self($parsed, $postId);
    }

    public function argument(): string
    {
        return $this->date->format(PickupClosure::DATE_FORMAT) . '.' . $this->postId;
    }

    /** @return array{date: string, postId: int} */
    public function jsonSerialize(): array
    {
        return ['date' => $this->date->format(PickupClosure::DATE_FORMAT), 'postId' => $this->postId];
    }
}
