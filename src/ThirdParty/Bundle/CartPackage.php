<?php

declare(strict_types=1);

namespace App\ThirdParty\Bundle;

use App\ThirdParty\Woo\CartLinePrice;
use App\ThirdParty\Woo\ProductOptions\ProductOptionsPipeline;

/**
 * @phpstan-type CartItem array<string, mixed>
 */
final readonly class CartPackage
{
    private const float ROUNDING = 0.000001;

    /**
     * @param non-empty-array<string, non-empty-array<string, CartItem>> $copies
     */
    private function __construct(
        public int $bundleId,
        public string $title,
        private array $copies,
    ) {
    }

    /**
     * @return array<string, self>
     */
    public static function inCart(\WC_Cart $cart): array
    {
        $copies = [];
        $labels = [];
        foreach ($cart->get_cart() as $key => $item) {
            $bundle = BundleReference::inItem($item);
            if ($bundle === null || $bundle->token === '') {
                continue;
            }
            $copies[$bundle->token][(string) $key] = $item;
            $labels[$bundle->token] ??= $bundle;
        }

        $groups = [];
        foreach ($copies as $token => $items) {
            $groups[$labels[$token]->id . '#' . self::contentsOf($items)][$token] = $items;
        }

        $packages = [];
        foreach ($groups as $group) {
            $token = (string) array_key_first($group);
            $packages[$token] = new self($labels[$token]->id, $labels[$token]->title, $group);
        }

        return $packages;
    }

    public static function find(\WC_Cart $cart, string $token): ?self
    {
        return array_find(self::inCart($cart), static fn (self $package): bool => $package->contains($token));
    }

    public function contains(string $token): bool
    {
        return isset($this->copies[$token]);
    }

    public function quantity(): int
    {
        return count($this->copies);
    }

    public function unitPrice(float $savings): float
    {
        $decimals = wc_get_price_decimals();
        $dishes = array_map(static fn (array $item): float => round(CartLinePrice::of($item)->line, $decimals), $this->firstCopy());

        return round(array_sum($dishes) - round($savings, $decimals), $decimals);
    }

    /**
     * @param array<string, int> $lines
     */
    public function copiesIn(array $lines): int
    {
        return count(array_filter($this->copies, static fn (array $copy): bool => array_intersect_key($copy, $lines) !== []));
    }

    /**
     * @return list<PackageLine>
     */
    public function lines(): array
    {
        return array_map(PackageLine::fromCartItem(...), array_values($this->firstCopy()));
    }

    /**
     * @return list<string>
     */
    public function keysOfLast(int $copies): array
    {
        return array_merge(...array_map(array_keys(...), array_values(array_slice($this->copies, -$copies))));
    }

    /**
     * @return list<float>
     */
    public function savingsPerLine(float $savings): array
    {
        $prices = array_map(static function (PackageLine $line): float {
            $product = wc_get_product($line->productId);

            return $product instanceof \WC_Product ? (float) $product->get_price() * $line->quantity : 0.0;
        }, $this->lines());
        $total = array_sum($prices);
        $cents = (int) round($savings * 100);
        if ($cents <= 0 || $total <= 0) {
            return array_map(static fn (): float => 0.0, $prices);
        }

        $exact = array_map(static fn (float $price): float => $cents * $price / $total, $prices);
        $whole = array_map(static fn (float $share): int => (int) floor($share + self::ROUNDING), $exact);
        $rests = array_map(static fn (float $share, int $floor): float => $share - $floor, $exact, $whole);
        arsort($rests);
        $raised = array_slice(array_keys($rests), 0, $cents - array_sum($whole));

        return array_map(static fn (int $share, int $line): float => ($share + (int) in_array($line, $raised, true)) / 100, $whole, array_keys($whole));
    }

    /**
     * @return non-empty-array<string, CartItem>
     */
    public function firstCopy(): array
    {
        return array_first($this->copies);
    }

    /**
     * @param array<string, CartItem> $items
     */
    private static function contentsOf(array $items): string
    {
        $identities = array_map(self::identityOf(...), $items);
        sort($identities, SORT_STRING);

        return implode('#', $identities);
    }

    /**
     * @param CartItem $item
     */
    private static function identityOf(array $item): string
    {
        $choices = [];
        $stored = $item[ProductOptionsPipeline::CART_META_KEY] ?? null;
        foreach (is_array($stored) ? $stored : [] as $choice) {
            $choices[] = is_array($choice) ? [(string) ($choice['group'] ?? ''), (string) ($choice['slug'] ?? '')] : [];
        }
        sort($choices);

        return (string) wp_json_encode([(int) ($item['product_id'] ?? 0), (int) ($item['variation_id'] ?? 0), (int) $item['quantity'], $choices]);
    }
}
