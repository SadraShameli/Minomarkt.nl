<?php

declare(strict_types=1);

namespace App\ThirdParty\Woo\ProductOptions;

final readonly class OptionSelection
{
    public function __construct(
        public string $groupLabel,
        public string $label,
        public float $priceDelta,
    ) {
    }

    public static function fromMeta(mixed $raw): ?self
    {
        if (!is_array($raw) || empty($raw['groupLabel']) || empty($raw['label'])) {
            return null;
        }

        return new self(
            (string) $raw['groupLabel'],
            (string) $raw['label'],
            (float) ($raw['priceDelta'] ?? 0),
        );
    }
}
