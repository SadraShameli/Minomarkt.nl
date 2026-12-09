<?php

declare(strict_types=1);

namespace App\Admin\Action\Pickup;

use App\Admin\Action\AdminActionInput;
use App\Admin\Action\AdminActionKey;
use App\Admin\Action\DateArgument;
use App\Admin\Action\InvalidAdminActionInput;

final readonly class PickupCloseInput implements AdminActionInput
{
    public const MAX_REASON_LENGTH = 120;

    public const MAX_DAYS_AHEAD = 365;

    private const DATE_FORMAT = 'Y-m-d';

    private const SEPARATOR = ' ';

    public \DateTimeImmutable $date;

    public string $reason;

    public function __construct(\DateTimeImmutable $date, string $reason = '')
    {
        $this->date = $date->setTime(0, 0);
        $this->reason = mb_substr(trim((string) preg_replace('/\s+/u', ' ', $reason)), 0, self::MAX_REASON_LENGTH);
    }

    public static function parse(string $date, string $reason = ''): self
    {
        $today = (new \DateTimeImmutable('now', wp_timezone()))->setTime(0, 0);
        $parsed = DateArgument::date($date, $today);

        if ($parsed === null || $parsed < $today || $parsed > $today->modify(sprintf('+%d days', self::MAX_DAYS_AHEAD))) {
            throw InvalidAdminActionInput::forField(AdminActionKey::PickupClose, 'date');
        }

        return new self($parsed, $reason);
    }

    public static function fromArgument(string $argument): self
    {
        [$date, $reason] = array_pad(explode(self::SEPARATOR, trim($argument), 2), 2, '');

        return self::parse($date, $reason);
    }

    /**
     * @param array<string, mixed> $data
     */
    public static function fromArray(array $data): self
    {
        $date = $data['date'] ?? null;
        $reason = $data['reason'] ?? null;
        $parsed = is_string($date) ? \DateTimeImmutable::createFromFormat('!' . self::DATE_FORMAT, $date, wp_timezone()) : false;

        if (!$parsed instanceof \DateTimeImmutable || $parsed->format(self::DATE_FORMAT) !== $date || !is_string($reason)) {
            throw InvalidAdminActionInput::forField(AdminActionKey::PickupClose, 'input');
        }

        return new self($parsed, $reason);
    }

    public function dateKey(): string
    {
        return $this->date->format(self::DATE_FORMAT);
    }

    public function argument(): string
    {
        return trim($this->dateKey() . self::SEPARATOR . $this->reason);
    }

    /**
     * @return array{date: string, reason: string}
     */
    public function jsonSerialize(): array
    {
        return ['date' => $this->dateKey(), 'reason' => $this->reason];
    }
}
