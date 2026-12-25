<?php

declare(strict_types=1);

namespace App\Helpers;

use App\ThirdParty\Bundle\Bundle;
use App\ThirdParty\Bundle\CartPackage;
use App\ThirdParty\Woo\ProductOptions\OptionChoices;
use App\ThirdParty\Woo\ProductOptions\ProductOptions;
use App\ThirdParty\Woo\ProductOptions\ProductOptionsPipeline;

final readonly class CartLineChange
{
    public string $choices;

    /**
     * @param array<int, array<array-key, mixed>> $choicesPerDish
     */
    private function __construct(public int $id, array $choicesPerDish)
    {
        $this->choices = (string) wp_json_encode((object) array_map(static fn (array $choices): object => (object) $choices, $choicesPerDish));
    }

    /**
     * @param array<string, mixed> $item
     */
    public static function ofDish(array $item): ?self
    {
        $productId = (int) $item['product_id'];

        return AddToCartEligibility::allows($item['data']) && ProductOptions::registry()->getForProduct($productId) !== []
            ? new self($productId, [OptionChoices::fromStored($item[ProductOptionsPipeline::CART_META_KEY] ?? null)->input()])
            : null;
    }

    public static function ofPackage(CartPackage $package): ?self
    {
        $bundle = Bundle::find($package->bundleId);
        if ($bundle === null || !$bundle->requiresConfiguration() || !$bundle->isAvailable()) {
            return null;
        }

        return new self($bundle->id, self::choicesPerDish($bundle, $package));
    }

    /**
     * @return array<int, array<array-key, mixed>>
     */
    private static function choicesPerDish(Bundle $bundle, CartPackage $package): array
    {
        $lines = $package->lines();
        $left = array_column($lines, 'quantity');
        $choices = [];
        foreach ($bundle->items as $index => $item) {
            foreach ($lines as $position => $line) {
                if ($line->productId === $item->productId && $left[$position] >= $item->quantity) {
                    $choices[$index] = $line->selections;
                    $left[$position] -= $item->quantity;
                    break;
                }
            }
        }

        return $choices;
    }
}
