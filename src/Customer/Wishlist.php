<?php

declare(strict_types=1);

namespace App\Customer;

final readonly class Wishlist
{
    private const META = 'mino_wishlist';

    /**
     * @param array<int, int> $productIds
     */
    public function __construct(public array $productIds = [])
    {
    }

    public static function loadFor(int $userId): self
    {
        if ($userId <= 0) {
            return new self();
        }

        $raw = get_user_meta($userId, self::META, true);
        $ids = is_array($raw) ? array_values(array_unique(array_map('intval', $raw))) : [];

        return new self($ids);
    }

    public function persistTo(int $userId): void
    {
        if ($userId <= 0) {
            return;
        }

        update_user_meta($userId, self::META, array_values($this->productIds));
    }

    public static function forget(int $userId): bool
    {
        if ($userId <= 0) {
            return false;
        }

        return delete_user_meta($userId, self::META);
    }

    public function has(int $productId): bool
    {
        return in_array($productId, $this->productIds, true);
    }

    public function with(int $productId, ?int $place = null): self
    {
        if ($this->has($productId)) {
            return $this;
        }

        $productIds = $this->productIds;
        array_splice($productIds, $place ?? count($productIds), 0, [$productId]);

        return new self($productIds);
    }

    public function without(int $productId): self
    {
        return new self(array_values(array_filter(
            $this->productIds,
            static fn (int $id): bool => $id !== $productId,
        )));
    }
}
