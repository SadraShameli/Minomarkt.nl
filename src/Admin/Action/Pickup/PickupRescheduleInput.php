<?php

declare(strict_types=1);

namespace App\Admin\Action\Pickup;

use App\Admin\Action\AdminActionInput;
use App\Admin\Action\AdminActionKey;
use App\Admin\Action\DateArgument;
use App\Admin\Action\InvalidAdminActionInput;
use App\Admin\Interaction\FormSubmission;
use App\Admin\Interaction\PickupRescheduleChatForm;

final readonly class PickupRescheduleInput implements AdminActionInput
{
    public const ORDER_FIELD = 'order';

    private const COMPACT_PATTERN = '/^(\d+)\.(\d+)(\.f)?$/';

    private const COMPACT_SEPARATOR = '.';

    private const FORCE_MARKER = 'f';

    private const NUMBER_PREFIX = '#';

    public function __construct(
        public int $orderId,
        public \DateTimeImmutable $start,
        public bool $force = false,
        public ?int $expectedSlotStart = null,
    ) {
        if ($orderId <= 0) {
            throw InvalidAdminActionInput::forField(AdminActionKey::PickupReschedule, self::ORDER_FIELD, __('Vul het bestelnummer in', 'minomarkt'));
        }
    }

    public static function isCompact(string $argument): bool
    {
        return preg_match(self::COMPACT_PATTERN, $argument) === 1;
    }

    public static function fromArgument(string $argument): self
    {
        if (preg_match(self::COMPACT_PATTERN, $argument, $matches) !== 1) {
            throw InvalidAdminActionInput::forField(AdminActionKey::PickupReschedule, 'argument');
        }

        return new self((int) $matches[1], self::fromTimestamp((int) $matches[2]), ($matches[3] ?? '') !== '');
    }

    public static function parse(string $order, string $date, string $time): self
    {
        $order = ltrim(trim($order), self::NUMBER_PREFIX);
        if (!ctype_digit($order)) {
            throw InvalidAdminActionInput::forField(AdminActionKey::PickupReschedule, self::ORDER_FIELD, __('Vul het bestelnummer in', 'minomarkt'));
        }

        $day = DateArgument::date($date);
        if ($day === null) {
            throw InvalidAdminActionInput::forField(AdminActionKey::PickupReschedule, PickupRescheduleChatForm::DATE, __('Vul een datum in, bijvoorbeeld morgen of 3-10', 'minomarkt'));
        }

        $minutes = DateArgument::minutes($time);
        if ($minutes === null) {
            throw InvalidAdminActionInput::forField(AdminActionKey::PickupReschedule, PickupRescheduleChatForm::TIME, __('Vul een tijd in, bijvoorbeeld 17:30', 'minomarkt'));
        }

        $start = DateArgument::at($day, $minutes);
        if ($start <= new \DateTimeImmutable('now', wp_timezone())) {
            throw InvalidAdminActionInput::forField(AdminActionKey::PickupReschedule, PickupRescheduleChatForm::DATE, __('Kies een afhaalmoment dat nog niet voorbij is', 'minomarkt'));
        }

        return new self((int) $order, $start);
    }

    public static function fromForm(FormSubmission $submission): self
    {
        return self::parse(
            $submission->context,
            $submission->value(PickupRescheduleChatForm::DATE),
            $submission->value(PickupRescheduleChatForm::TIME),
        );
    }

    /**
     * @param array<string, mixed> $data
     */
    public static function fromArray(array $data): self
    {
        $orderId = $data['orderId'] ?? null;
        $start = $data['start'] ?? null;
        $force = $data['force'] ?? null;
        $expected = $data['expectedSlotStart'] ?? null;
        if (!is_int($orderId) || !is_int($start) || !is_bool($force) || ($expected !== null && !is_int($expected))) {
            throw InvalidAdminActionInput::forField(AdminActionKey::PickupReschedule, 'input');
        }

        return new self($orderId, self::fromTimestamp($start), $force, $expected);
    }

    public function forced(): self
    {
        return new self($this->orderId, $this->start, true, $this->expectedSlotStart);
    }

    public function expectingSlot(?\DateTimeImmutable $start): self
    {
        return new self($this->orderId, $this->start, $this->force, $start?->getTimestamp() ?? 0);
    }

    public function argument(): string
    {
        $parts = [(string) $this->orderId, (string) $this->start->getTimestamp()];
        if ($this->force) {
            $parts[] = self::FORCE_MARKER;
        }

        return implode(self::COMPACT_SEPARATOR, $parts);
    }

    /**
     * @return array{orderId: int, start: int, force: bool, expectedSlotStart: int|null}
     */
    public function jsonSerialize(): array
    {
        return ['orderId' => $this->orderId, 'start' => $this->start->getTimestamp(), 'force' => $this->force, 'expectedSlotStart' => $this->expectedSlotStart];
    }

    private static function fromTimestamp(int $timestamp): \DateTimeImmutable
    {
        return (new \DateTimeImmutable('@' . $timestamp))->setTimezone(wp_timezone());
    }
}
