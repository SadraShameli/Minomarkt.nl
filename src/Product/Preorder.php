<?php

declare(strict_types=1);

namespace App\Product;

final readonly class Preorder
{
    private const PICKUP_DATE_FORMATS = ['Ymd', 'Y-m-d'];

    private const ORDER_UNTIL_FORMAT = 'Y-m-d H:i:s';

    private const DATE_KEY_FORMAT = 'Y-m-d';

    private const PICKUP_LABEL_FORMAT = 'l j F';

    private const ORDER_UNTIL_LABEL_FORMAT = 'l j F H:i';

    public function __construct(
        public \DateTimeImmutable $pickupDate,
        public \DateTimeImmutable $orderUntil,
    ) {
    }

    public static function fromFieldValues(mixed $pickupDate, mixed $orderUntil): ?self
    {
        $pickup = self::parse($pickupDate, ...self::PICKUP_DATE_FORMATS);
        if ($pickup === null) {
            return null;
        }

        if (self::isBlank($orderUntil)) {
            return new self($pickup, $pickup);
        }

        $until = self::parse($orderUntil, self::ORDER_UNTIL_FORMAT);

        return $until === null ? null : new self($pickup, $until);
    }

    public static function isBlank(mixed $value): bool
    {
        return $value === null || $value === false || (is_string($value) && trim($value) === '');
    }

    public function isOpen(\DateTimeImmutable $now): bool
    {
        return $now <= $this->orderUntil && $now < $this->pickupDate->modify('+1 day');
    }

    public function isOpenNow(): bool
    {
        return $this->isOpen(new \DateTimeImmutable('now', wp_timezone()));
    }

    public function pickupDateKey(): string
    {
        return $this->pickupDate->format(self::DATE_KEY_FORMAT);
    }

    public function pickupLabel(): string
    {
        return (string) wp_date(self::PICKUP_LABEL_FORMAT, $this->pickupDate->getTimestamp());
    }

    public function orderUntilLabel(): string
    {
        return (string) wp_date(self::ORDER_UNTIL_LABEL_FORMAT, $this->orderUntil->getTimestamp());
    }

    private static function parse(mixed $value, string ...$formats): ?\DateTimeImmutable
    {
        if (!is_string($value)) {
            return null;
        }

        $raw = trim($value);
        foreach ($formats as $format) {
            $parsed = \DateTimeImmutable::createFromFormat('!' . $format, $raw, wp_timezone());
            if ($parsed !== false && $parsed->format($format) === $raw) {
                return $parsed;
            }
        }

        return null;
    }
}
