<?php

declare(strict_types=1);

namespace App\ThirdParty\Bundle;

final readonly class BundleWindowItem
{
    /**
     * @param list<array<string, mixed>> $groups
     */
    public function __construct(
        public int $index,
        public int $productId,
        public string $name,
        public int $quantity,
        public ?int $imageId,
        public array $groups,
    ) {
    }
}
