<?php

declare(strict_types=1);

namespace App\Product\Availability;

use Automattic\WooCommerce\Enums\ProductStockStatus;
use Automattic\WooCommerce\Enums\ProductType;

final readonly class AvailabilityTarget
{
    public const KEY_PATTERN = '/^([a-z])(\d{1,10})(?:-(\d{1,4}))?$/D';

    public function __construct(
        public AvailabilityKind $kind,
        public int $postId,
        public int $row,
        public string $label,
        public string $context,
        public bool $available,
        public ?AvailabilityOutcome $manualBlock = null,
    ) {
    }

    public static function isKey(string $key): bool
    {
        return preg_match(self::KEY_PATTERN, $key) === 1;
    }

    public static function productBlock(\WC_Product $product): ?AvailabilityOutcome
    {
        return match (true) {
            $product->get_manage_stock('edit') || $product->managing_stock() => AvailabilityOutcome::ManagedStock,
            !$product->is_type(ProductType::SIMPLE), !in_array($product->get_stock_status('edit'), [ProductStockStatus::IN_STOCK, ProductStockStatus::OUT_OF_STOCK], true) => AvailabilityOutcome::Unsupported,
            default => null,
        };
    }

    public function key(): string
    {
        return match ($this->kind) {
            AvailabilityKind::Product => sprintf('%s%d', $this->kind->value, $this->postId),
            AvailabilityKind::Option => sprintf('%s%d-%d', $this->kind->value, $this->postId, $this->row),
        };
    }

    public function version(): string
    {
        return match ($this->kind) {
            AvailabilityKind::Product => '',
            AvailabilityKind::Option => sanitize_title($this->label),
        };
    }
}
