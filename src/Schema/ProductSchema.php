<?php

declare(strict_types=1);

namespace App\Schema;

use App\Product\Product;
use App\Product\ProductRating;
use App\Product\ProductReview;
use App\Product\ProductReviewQuery;
use App\ThirdParty\Woo\ProductOptions\ProductOptions;
use App\ThirdParty\Woo\ProductOptions\CatalogPrice;
use App\ThirdParty\Woo\ProductOptions\CatalogPriceUnavailable;

final class ProductSchema
{
    private const BRAND_TAXONOMY = 'product_brand';

    private const REVIEW_LIMIT = 5;

    private const WORST_RATING = '1';

    public function __construct(private readonly Product $product)
    {
    }

    /**
     * @return array<string, mixed>
     */
    public function build(): array
    {
        $wc = $this->product->wc();
        $url = (string) get_permalink($this->product->id());
        $reviews = ProductReviewQuery::latestApproved($this->product->id(), self::REVIEW_LIMIT);

        $schema = [
            '@type' => 'Product',
            '@id' => $url . '#product',
            'name' => html_entity_decode($this->product->name(), ENT_QUOTES | ENT_HTML5),
            'url' => $url,
            'sku' => $this->sku($wc),
            'description' => $this->description($wc),
            'image' => $this->images(),
            'category' => $this->primaryCategory(),
            'brand' => $this->brand(),
            'weight' => $this->weight($wc),
            'offers' => $this->offers($wc, $url),
            'aggregateRating' => $this->aggregateRating($wc, $reviews),
            'review' => $this->reviews($reviews),
        ];

        return array_filter(
            $schema,
            static fn (mixed $value): bool => $value !== '' && $value !== [],
        );
    }

    private function sku(\WC_Product $wc): string
    {
        $sku = (string) $wc->get_sku();

        return $sku !== '' ? $sku : (string) $this->product->id();
    }

    private function description(\WC_Product $wc): string
    {
        $description = (string) ($wc->get_short_description() ?: $wc->get_description());

        return $this->cleanText($description);
    }

    /**
     * @return array<int, string>
     */
    private function images(): array
    {
        $wc = $this->product->wc();
        $imageIds = array_filter(array_merge(
            [(int) $wc->get_image_id()],
            array_map('intval', $wc->get_gallery_image_ids()),
        ));

        $images = [];
        foreach ($imageIds as $imageId) {
            $url = wp_get_attachment_image_url($imageId, 'full');
            if (is_string($url) && $url !== '') {
                $images[] = $url;
            }
        }

        return array_values(array_unique($images));
    }

    private function primaryCategory(): string
    {
        $names = wp_get_post_terms($this->product->id(), 'product_cat', ['fields' => 'names']);
        if (is_wp_error($names) || $names === []) {
            return '';
        }

        return $this->cleanText((string) $names[0]);
    }

    /**
     * @return array<string, string>
     */
    private function brand(): array
    {
        $names = wp_get_post_terms($this->product->id(), self::BRAND_TAXONOMY, ['fields' => 'names']);

        return !is_wp_error($names) && $names !== []
            ? BrandSchema::named((string) $names[0])
            : BrandSchema::site();
    }

    /**
     * @return array<string, mixed>
     */
    private function weight(\WC_Product $wc): array
    {
        $weight = (float) $wc->get_weight();
        if ($weight > 0) {
            return [
                '@type' => 'QuantitativeValue',
                'value' => $weight,
                'unitCode' => $this->weightUnitCode((string) get_option('woocommerce_weight_unit')),
            ];
        }

        return [];
    }

    private function weightUnitCode(string $unit): string
    {
        return WeightUnit::tryFrom(strtolower($unit))?->code() ?? 'GRM';
    }

    /**
     * @return array<string, mixed>
     */
    private function offers(\WC_Product $wc, string $url): array
    {
        try {
            $price = $this->lowestPrice($wc);
        } catch (CatalogPriceUnavailable $error) {
            error_log('[Mino ProductSchema] ' . $error->getMessage());

            return [];
        }

        return [
            '@type' => 'Offer',
            'price' => SchemaPrice::format($price),
            'priceCurrency' => get_woocommerce_currency(),
            'availability' => Availability::fromProduct($wc)->value,
            'url' => $url,
        ] + OfferPolicy::pickupFromRestaurant();
    }

    private function lowestPrice(\WC_Product $wc): float
    {
        return min(array_map(
            static fn (CatalogPrice $price): float => $price->display($wc)->amount,
            ProductOptions::prices()->requiredChoices($wc),
        ));
    }

    /**
     * @param list<ProductReview> $reviews
     * @return array<string, mixed>
     */
    private function aggregateRating(\WC_Product $wc, array $reviews): array
    {
        $rating = ProductRating::fromProduct($wc);
        if (!$rating->hasRatings() || $reviews === []) {
            return [];
        }

        return [
            '@type' => 'AggregateRating',
            'ratingValue' => number_format($rating->average, 1, '.', ''),
            'ratingCount' => $rating->ratingCount,
            'reviewCount' => $rating->reviewCount,
        ] + $this->ratingScale();
    }

    /**
     * @param list<ProductReview> $reviews
     * @return array<int, array<string, mixed>>
     */
    private function reviews(array $reviews): array
    {
        $rated = array_filter(
            $reviews,
            static fn (ProductReview $review): bool => $review->rating > 0,
        );

        return array_values(array_map(
            fn (ProductReview $review): array => [
                '@type' => 'Review',
                'author' => [
                    '@type' => 'Person',
                    'name' => $this->cleanText($review->author),
                ],
                'datePublished' => $review->publishedAt->setTimezone(wp_timezone())->format('Y-m-d'),
                'reviewBody' => $this->cleanText($review->body),
                'reviewRating' => [
                    '@type' => 'Rating',
                    'ratingValue' => $review->rating,
                ] + $this->ratingScale(),
            ],
            $rated,
        ));
    }

    /**
     * @return array<string, string>
     */
    private function ratingScale(): array
    {
        return [
            'bestRating' => (string) ProductRating::MAX_STARS,
            'worstRating' => self::WORST_RATING,
        ];
    }

    private function cleanText(string $value): string
    {
        return wp_strip_all_tags(html_entity_decode(trim($value), ENT_QUOTES | ENT_HTML5));
    }
}
