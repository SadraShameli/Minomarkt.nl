<?php

declare(strict_types=1);

namespace App\ThirdParty\Bundle;

use App\Helpers\WcNotices;
use App\ThirdParty\Woo\ProductOptions\ProductOptions;
use App\ThirdParty\Woo\ProductOptions\ProductOptionsPipeline;

final readonly class PackageCart
{
    public function __construct(private \WC_Cart $cart)
    {
    }

    /**
     * @param list<PackageLine> $lines
     * @param list<string> $tokens
     */
    public function add(Bundle $bundle, array $lines, int $times, array $tokens = []): ?string
    {
        $contents = $this->cart->get_cart_contents();
        $removed = $this->cart->get_removed_cart_contents();
        $post = $_POST;
        wc_clear_notices();

        for ($package = 0; $package < $times; ++$package) {
            if ($this->addOne($bundle, $lines, $tokens[$package] ?? wp_generate_uuid4())) {
                continue;
            }

            array_map($this->cart->remove_cart_item(...), array_keys(array_diff_key($this->cart->get_cart_contents(), $contents)));
            $this->cart->set_removed_cart_contents($removed);
            $this->cart->calculate_totals();
            $_POST = $post;
            $refusal = WcNotices::firstError(self::incompleteMessage());
            wc_clear_notices();

            return $refusal;
        }

        $_POST = $post;

        return null;
    }

    /**
     * @param list<PackageLine> $lines
     */
    public static function obstacle(Bundle $bundle, array $lines, int $packages = 1): ?string
    {
        if (!self::isComplete($bundle, self::quantitiesOf($lines))) {
            return self::incompleteMessage();
        }

        $unavailable = self::unavailableMessage($bundle, $packages);

        return $unavailable !== '' ? $unavailable : null;
    }

    /**
     * @param list<PackageLine> $lines
     * @return list<string>
     */
    public static function optionErrors(array $lines): array
    {
        $validator = ProductOptions::validator();

        return array_merge(...array_map(
            static fn (PackageLine $line): array => array_values($validator->validate($line->productId, $line->selections)['errors']),
            $lines,
        ));
    }

    public static function unavailableMessage(Bundle $bundle, int $packages): string
    {
        $unavailable = array_filter($bundle->items, static fn (BundleItem $item): bool => !$item->isAvailable($packages));

        return implode(' ', array_map(static function (BundleItem $item): string {
            $product = wc_get_product($item->productId);

            return sprintf(
                __('"%s" is niet beschikbaar.', 'minomarkt'),
                $product instanceof \WC_Product ? $product->get_name() : '#' . $item->productId,
            );
        }, $unavailable));
    }

    /**
     * @param array<int, int> $presentQuantities
     */
    public static function isComplete(Bundle $bundle, array $presentQuantities): bool
    {
        $expected = [];
        foreach ($bundle->items as $item) {
            $expected[$item->productId] = ($expected[$item->productId] ?? 0) + $item->quantity;
        }

        return array_all(
            $expected,
            static fn (int $quantity, int $productId): bool => ($presentQuantities[$productId] ?? 0) >= $quantity,
        );
    }

    /**
     * @param list<PackageLine> $lines
     */
    private function addOne(Bundle $bundle, array $lines, string $token): bool
    {
        $package = (new BundleReference($bundle->id, $token, $bundle->title))->toCartData();

        return array_all($lines, function (PackageLine $line) use ($package): bool {
            $_POST[ProductOptionsPipeline::POST_KEY] = $line->selections;

            return (bool) apply_filters('woocommerce_add_to_cart_validation', true, $line->productId, $line->quantity)
                && is_string($this->cart->add_to_cart($line->productId, $line->quantity, 0, [], $package));
        });
    }

    public static function incompleteMessage(): string
    {
        return __('Kon dit pakket niet volledig toevoegen.', 'minomarkt');
    }

    /**
     * @param list<PackageLine> $lines
     * @return array<int, int>
     */
    private static function quantitiesOf(array $lines): array
    {
        $quantities = [];
        foreach ($lines as $line) {
            $quantities[$line->productId] = ($quantities[$line->productId] ?? 0) + $line->quantity;
        }

        return $quantities;
    }
}
