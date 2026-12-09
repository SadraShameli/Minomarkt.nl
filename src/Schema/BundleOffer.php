<?php

declare(strict_types=1);

namespace App\Schema;

use App\ThirdParty\Bundle\Bundle;
use App\ThirdParty\Bundle\BundleDiscount;
use App\ThirdParty\Woo\ProductOptions\OptionGroupRegistry;

final readonly class BundleOffer
{
    private const string STRIKETHROUGH_PRICE = 'https://schema.org/StrikethroughPrice';

    private function __construct(
        public float $price,
        public float $originalPrice,
        public Availability $availability,
    ) {
    }

    public static function fromBundle(Bundle $bundle, OptionGroupRegistry $registry): ?self
    {
        if ($bundle->items === []) {
            return null;
        }

        $quantities = [];
        foreach ($bundle->items as $item) {
            if ($item->quantity < 1) {
                return null;
            }
            $quantities[$item->productId] = ($quantities[$item->productId] ?? 0) + $item->quantity;
        }

        $configurable = $bundle->itemsNeedingOptions();
        $minimum = 0.0;
        $availability = Availability::IN_STOCK;

        foreach ($bundle->items as $index => $item) {
            $product = wc_get_product($item->productId);
            if (!$product instanceof \WC_Product || $product->get_price() === '') {
                return null;
            }

            $groups = isset($configurable[$index]) ? $registry->getForProduct($item->productId) : [];
            $bounds = OptionPriceBounds::forGroups($groups);
            if ($bounds === null) {
                return null;
            }
            $base = (float) $product->get_price();
            if ($base + $bounds->minimum < 0) {
                return null;
            }
            $minimum += (float) wc_get_price_to_display($product, ['price' => $base + $bounds->minimum, 'qty' => $item->quantity]);

            $componentAvailability = Availability::fromProduct($product);
            if (!$product->is_purchasable() || !$product->has_enough_stock($quantities[$item->productId]) || $componentAvailability === Availability::OUT_OF_STOCK) {
                $availability = Availability::OUT_OF_STOCK;
            } elseif ($componentAvailability === Availability::PRE_ORDER && $availability === Availability::IN_STOCK) {
                $availability = Availability::PRE_ORDER;
            }
        }

        $discount = BundleDiscount::fromBundle($bundle, $bundle->title, WC()->customer);
        $displayDiscount = get_option('woocommerce_tax_display_shop') === 'incl' ? $discount->gross : $discount->net();

        return new self(max(0.0, $minimum - $displayDiscount), $minimum, $availability);
    }

    /**
     * @return array{'@type': string, price: string, priceCurrency: string, availability: string, url: string, seller: array{'@id': string}, shippingDetails: array{'@type': string, shippingDestination: array{'@type': string, addressCountry: string}, doesNotShip: bool}, hasMerchantReturnPolicy: array{'@type': string, applicableCountry: string, returnPolicyCategory: string}, priceSpecification?: array{'@type': string, priceType: string, price: string, priceCurrency: string}}
     */
    public function toArray(string $url): array
    {
        $currency = get_woocommerce_currency();
        $price = SchemaPrice::format($this->price);
        $originalPrice = SchemaPrice::format($this->originalPrice);
        $offer = [
            '@type' => 'Offer',
            'price' => $price,
            'priceCurrency' => $currency,
            'availability' => $this->availability->value,
            'url' => $url,
        ] + OfferPolicy::pickupFromRestaurant();

        if ($originalPrice !== $price) {
            $offer['priceSpecification'] = [
                '@type' => 'UnitPriceSpecification',
                'priceType' => self::STRIKETHROUGH_PRICE,
                'price' => $originalPrice,
                'priceCurrency' => $currency,
            ];
        }

        return $offer;
    }
}
