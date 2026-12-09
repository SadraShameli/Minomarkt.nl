<?php

declare(strict_types=1);

namespace App\ThirdParty\Loyalty;

final readonly class LoyaltyCouponCode
{
    private const PREFIX = 'mino-punten-';

    private const LEGACY_CODE = 'mino-punten';

    private const HASH_LENGTH = 12;

    private function __construct(
        public string $value,
        private bool $isLegacy,
    ) {
    }

    public static function forUser(int $userId): self
    {
        return new self(self::PREFIX . substr(wp_hash(self::PREFIX . $userId), 0, self::HASH_LENGTH), false);
    }

    public static function fromCode(string $code): ?self
    {
        $code = wc_format_coupon_code($code);

        if ($code === self::LEGACY_CODE) {
            return new self($code, true);
        }

        $isOwnFormat = str_starts_with($code, self::PREFIX)
            && strlen($code) === strlen(self::PREFIX) + self::HASH_LENGTH
            && ctype_xdigit(substr($code, strlen(self::PREFIX)));

        return $isOwnFormat ? new self($code, false) : null;
    }

    public function belongsTo(int $userId): bool
    {
        if ($userId <= 0 || $this->isLegacy) {
            return false;
        }

        return hash_equals(self::forUser($userId)->value, $this->value);
    }

    public function isLegacy(): bool
    {
        return $this->isLegacy;
    }
}
