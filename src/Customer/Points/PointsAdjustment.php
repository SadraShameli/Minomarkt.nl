<?php

declare(strict_types=1);

namespace App\Customer\Points;

final readonly class PointsAdjustment
{
    public const MAX_POINTS = 100000;

    public const MAX_REASON_LENGTH = 120;

    public const REFERENCE_PATTERN = '/^[a-z0-9][a-z0-9_-]{7,63}$/';

    private const REFERENCE_PREFIX = 'mp-';

    public function __construct(
        public int $userId,
        public int $delta,
        public string $reason,
        public string $reference,
    ) {
    }

    public static function newReference(): string
    {
        return self::REFERENCE_PREFIX . bin2hex(random_bytes(10));
    }

    public static function isValidReference(string $reference): bool
    {
        return preg_match(self::REFERENCE_PATTERN, $reference) === 1;
    }

    public static function isValidDelta(int $delta): bool
    {
        return $delta !== 0 && abs($delta) <= self::MAX_POINTS;
    }
}
