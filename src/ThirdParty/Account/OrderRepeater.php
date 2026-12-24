<?php

declare(strict_types=1);

namespace App\ThirdParty\Account;

use App\Helpers\WcNotices;
use App\ThirdParty\Bundle\Bundle;
use App\ThirdParty\Bundle\OrderContents;
use App\ThirdParty\Bundle\OrderedPackage;
use App\ThirdParty\Bundle\PackageCart;
use App\ThirdParty\Woo\ProductOptions\OrderedOptions;
use App\ThirdParty\Woo\ProductOptions\ProductOptionsPipeline;

final class OrderRepeater
{
    private RepeatedOrder $result;

    private function __construct(private readonly \WC_Cart $cart)
    {
        $this->result = new RepeatedOrder();
    }

    public static function repeat(\WC_Order $order, \WC_Cart $cart): RepeatedOrder
    {
        $repeater = new self($cart);
        $post = $_POST;
        $contents = OrderContents::recognised($order);
        foreach ($contents->entries as $entry) {
            if ($entry instanceof OrderedPackage) {
                $repeater->addPackage($entry);
            } else {
                $repeater->addDish($entry);
            }
        }
        foreach ($contents->unknownPackages as $title) {
            $repeater->result->packageLoose($title, array_find(Bundle::published(), static fn (Bundle $bundle): bool => $bundle->title === $title));
        }
        $_POST = $post;

        return $repeater->result;
    }

    private function addPackage(OrderedPackage $package): void
    {
        $bundle = Bundle::find($package->bundleId);
        $lines = $package->lines();
        $reason = $bundle === null
            ? __('Dit pakket is niet beschikbaar.', 'minomarkt')
            : PackageCart::obstacle($bundle, $lines) ?? implode(' ', array_unique(PackageCart::optionErrors($lines)));
        if ($bundle === null || $reason !== '') {
            $this->result->packageLoose($package->title, $bundle, $reason);
            array_map($this->addDish(...), array_merge(...$package->copies));

            return;
        }

        $packages = new PackageCart($this->cart);
        for ($added = 0; $added < $package->quantity(); ++$added) {
            $refusal = $packages->add($bundle, $lines, 1);
            if ($refusal !== null) {
                $this->result->packageRefused($package->title, $package->quantity() - $added, $package->quantity(), $refusal);
                break;
            }
        }
        $this->result->added += (int) ($added > 0);
    }

    private function addDish(\WC_Order_Item_Product $item): void
    {
        $product = $item->get_product();
        if (!$product instanceof \WC_Product || !$product->is_purchasable() || !$product->is_in_stock()) {
            $this->result->unavailable($item->get_name());

            return;
        }

        $quantity = (int) $item->get_quantity();
        $variation = $product instanceof \WC_Product_Variation ? $product : null;
        $productId = $variation !== null ? $variation->get_parent_id() : $product->get_id();
        $variationId = $variation !== null ? $variation->get_id() : 0;
        $attributes = $variation !== null ? $variation->get_variation_attributes() : [];
        $_POST[ProductOptionsPipeline::POST_KEY] = OrderedOptions::of($item)->input();

        wc_clear_notices();
        $isAdded = apply_filters('woocommerce_add_to_cart_validation', true, $productId, $quantity, $variationId, $attributes)
            && $this->cart->add_to_cart($productId, $quantity, $variationId, $attributes) !== false;
        $reason = WcNotices::firstError('');
        wc_clear_notices();

        if ($isAdded) {
            ++$this->result->added;
        } elseif ($reason !== '') {
            $this->result->refused($item, $reason);
        } else {
            $this->result->unavailable($item->get_name());
        }
    }
}
