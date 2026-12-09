<?php

declare(strict_types=1);

namespace App\ThirdParty\Woo\ProductOptions;

use App\Product\OptionBindingField;
use App\Product\Product;

final readonly class OptionStockField
{
    private function __construct(public OptionStockKey $key, private int $bindingRow, private int $overrideRow, public ?int $quantity)
    {
    }

    public static function load(OptionStockKey $key): self
    {
        $bindings = Product::find($key->productId)?->optionGroupBindings();
        $offset = (int) acf_get_setting('row_index_offset');
        if ($bindings === null) {
            throw new OptionInventoryRejected();
        }
        foreach ($bindings as $bindingIndex => $binding) {
            if ((int) ($binding[OptionBindingField::Group->value] ?? 0) !== $key->groupId) {
                continue;
            }
            $overrides = $binding[OptionBindingField::Overrides->value] ?? [];
            if ($overrides === false) {
                $overrides = [];
            }
            if (!is_array($overrides)) {
                throw new OptionInventoryStorageUnavailable();
            }
            foreach ($overrides as $overrideIndex => $override) {
                if (!is_array($override) || (!is_string($override[OptionBindingField::Slug->value] ?? null) || sanitize_title($override[OptionBindingField::Slug->value]) !== $key->slug)) {
                    continue;
                }
                $raw = $override[OptionBindingField::StockQuantity->value] ?? null;
                $quantity = $raw === null || $raw === '' ? null : filter_var($raw, FILTER_VALIDATE_INT, ['options' => ['min_range' => 0]]);
                if ($quantity === false || !is_int($bindingIndex) || !is_int($overrideIndex)) {
                    throw new OptionInventoryStorageUnavailable();
                }

                return new self($key, $bindingIndex + $offset, $overrideIndex + $offset, $quantity);
            }

            return new self($key, $bindingIndex + $offset, -1, null);
        }

        throw new OptionInventoryRejected();
    }

    public function take(int $quantity): int
    {
        if ($quantity < 0) {
            throw new OptionInventoryRejected();
        }
        if ($this->quantity === null || $quantity === 0) {
            return 0;
        }
        $this->change(-$quantity);

        return $quantity;
    }

    public function giveBack(int $quantity): void
    {
        if ($quantity < 0) {
            throw new OptionInventoryRejected();
        }
        if ($quantity > 0) {
            $this->change($quantity);
        }
    }

    private function change(int $delta): void
    {
        if ($this->quantity === null || $this->overrideRow < 0) {
            throw new OptionInventoryStorageUnavailable();
        }
        if ($delta > 0 && $this->quantity > PHP_INT_MAX - $delta) {
            throw new OptionInventoryRejected();
        }
        $next = $this->quantity + $delta;
        if ($next < 0) {
            throw new OptionInventoryRejected();
        }
        $saved = update_sub_field([Product::FIELD_OPTION_GROUP_BINDINGS, $this->bindingRow, OptionBindingField::Overrides->value, $this->overrideRow, OptionBindingField::StockQuantity->value], $next, $this->key->productId);
        acf_get_store('values')->reset();
        wp_cache_delete($this->key->productId, 'post_meta');
        if ($saved === false || self::load($this->key)->quantity !== $next) {
            throw new OptionInventoryStorageUnavailable();
        }
    }
}
