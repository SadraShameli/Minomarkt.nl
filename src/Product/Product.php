<?php

declare(strict_types=1);

namespace App\Product;

use Automattic\WooCommerce\Enums\ProductStatus;

final class Product
{
    private const int LOW_STOCK_THRESHOLD = 5;

    public const FIELD_OPTION_GROUP_BINDINGS = 'option_group_bindings';

    public const FIELD_PREORDER_PICKUP_DATE = 'preorder_pickup_date';

    public const FIELD_PREORDER_ORDER_UNTIL = 'preorder_order_until';

    public const FIELD_DEPOSIT_CLASS = 'deposit_class';

    public function __construct(private readonly \WC_Product $product)
    {
    }

    public static function from(\WC_Product $product): self
    {
        return new self($product);
    }

    public static function find(int $productId): ?self
    {
        if ($productId <= 0) {
            return null;
        }

        $product = wc_get_product($productId);

        return $product instanceof \WC_Product ? new self($product) : null;
    }

    public static function published(int $productId): ?self
    {
        $product = self::find($productId);

        return $product?->wc()->get_status() === ProductStatus::PUBLISH ? $product : null;
    }

    public static function isOpenToVisitor(int $productId): bool
    {
        return self::published($productId) !== null || current_user_can('edit_post', $productId);
    }

    public static function unavailableMessage(): string
    {
        return __('Dit gerecht is niet beschikbaar.', 'minomarkt');
    }

    public function wc(): \WC_Product
    {
        return $this->product;
    }

    public function id(): int
    {
        return (int) $this->product->get_id();
    }

    public function name(): string
    {
        return (string) $this->product->get_name();
    }

    public function ingredientList(): string
    {
        $terms = get_the_terms($this->id(), ProductTaxonomy::Ingredient->value);
        if (!is_array($terms)) {
            return '';
        }

        return implode(', ', array_map(
            static fn (\WP_Term $term): string => $term->name,
            IngredientTerms::sortByParentOrder(array_values($terms)),
        ));
    }

    public function blurb(): string
    {
        $intro = trim(wp_strip_all_tags($this->product->get_short_description()));
        if ($intro !== '') {
            return $intro;
        }

        $ingredients = $this->ingredientList();
        $name = mb_strtolower($this->name());
        foreach (explode(',', $ingredients) as $ingredient) {
            if (!str_contains($name, mb_strtolower(trim($ingredient)))) {
                return $ingredients;
            }
        }

        return '';
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    public function optionGroupBindings(): array
    {
        $bindings = get_field(self::FIELD_OPTION_GROUP_BINDINGS, $this->id());

        return is_array($bindings) ? $bindings : [];
    }

    public function isPreorder(): bool
    {
        return !Preorder::isBlank(get_field(self::FIELD_PREORDER_PICKUP_DATE, $this->id(), false));
    }

    public function preorder(): ?Preorder
    {
        return Preorder::fromFieldValues(
            get_field(self::FIELD_PREORDER_PICKUP_DATE, $this->id(), false),
            get_field(self::FIELD_PREORDER_ORDER_UNTIL, $this->id(), false),
        );
    }

    public function depositClass(): DepositClass
    {
        return DepositClass::tryFrom((string) get_field(self::FIELD_DEPOSIT_CLASS, $this->id())) ?? DepositClass::None;
    }

    public function stockStatus(): StockInfo
    {
        if (!$this->product->is_in_stock()) {
            return new StockInfo(StockStatus::OutOfStock, __('Niet op voorraad', 'minomarkt'), 0);
        }

        $managing = $this->product->managing_stock();
        $quantity = $managing ? (int) $this->product->get_stock_quantity() : -1;
        $threshold = self::LOW_STOCK_THRESHOLD;

        if ($managing && $quantity > 0 && $quantity <= $threshold) {
            return new StockInfo(StockStatus::LowStock, sprintf(__('Bijna op (%d over)', 'minomarkt'), $quantity), $quantity);
        }

        return new StockInfo(StockStatus::InStock, __('Op voorraad', 'minomarkt'), $quantity);
    }
}
