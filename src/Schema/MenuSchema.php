<?php

declare(strict_types=1);

namespace App\Schema;

use App\Helpers\HtmlText;
use App\Product\Product;
use App\ServiceArea\ShopFacts;

final class MenuSchema
{
    /**
     * @param array<int, array<string, mixed>> $sections
     */
    public function __construct(
        private readonly array $sections,
        private readonly bool $showIngredients = true,
    ) {
    }

    /**
     * @return array<string, mixed>|null
     */
    public function build(): ?array
    {
        $menuSections = [];
        foreach ($this->sections as $section) {
            $built = $this->buildSection($section);
            if ($built !== null) {
                $menuSections[] = $built;
            }
        }

        if ($menuSections === []) {
            return null;
        }

        return [
            '@type' => 'Menu',
            '@id' => self::nodeId(),
            'name' => sprintf(__('Menu van %s', 'minomarkt'), ShopFacts::name()),
            'inLanguage' => get_bloginfo('language'),
            'hasMenuSection' => $menuSections,
        ];
    }

    public static function nodeId(): string
    {
        return trailingslashit((string) home_url('/')) . '#menu';
    }

    /**
     * @param array<string, mixed> $section
     * @return array<string, mixed>|null
     */
    private function buildSection(array $section): ?array
    {
        $items = [];
        $childSections = [];

        foreach ($this->subsections($section) as $subsection) {
            $subItems = $this->buildItems($subsection);
            if ($subItems === []) {
                continue;
            }

            $name = HtmlText::plain((string) ($subsection['name'] ?? ''));
            if ($name === '' || $name === HtmlText::plain((string) ($section['name'] ?? ''))) {
                $items = array_merge($items, $subItems);

                continue;
            }

            $childSections[] = $this->section($subsection, $name, hasMenuItem: $subItems);
        }

        if ($items === [] && $childSections === []) {
            return null;
        }

        $built = $this->section($section, HtmlText::plain((string) ($section['name'] ?? '')));
        if ($items !== []) {
            $built['hasMenuItem'] = $items;
        }
        if ($childSections !== []) {
            $built['hasMenuSection'] = $childSections;
        }

        return $built;
    }

    /**
     * @param array<string, mixed>   $source
     * @param array<int, array<string, mixed>> $hasMenuItem
     * @return array<string, mixed>
     */
    private function section(array $source, string $name, array $hasMenuItem = []): array
    {
        $section = [
            '@type' => 'MenuSection',
            'name' => $name,
        ];

        $description = HtmlText::plain((string) ($source['description'] ?? ''));
        if ($description !== '') {
            $section['description'] = $description;
        }

        $image = $this->image($source);
        if ($image !== '') {
            $section['image'] = $image;
        }

        if ($hasMenuItem !== []) {
            $section['hasMenuItem'] = $hasMenuItem;
        }

        return $section;
    }

    /**
     * @param array<string, mixed> $source
     */
    private function image(array $source): string
    {
        $imageId = isset($source['image']) && is_numeric($source['image']) ? (int) $source['image'] : 0;
        if ($imageId <= 0) {
            $imageId = isset($source['id']) ? (int) get_term_meta((int) $source['id'], 'thumbnail_id', true) : 0;
        }

        if ($imageId <= 0) {
            return '';
        }

        $url = wp_get_attachment_image_url($imageId, 'full');

        return is_string($url) ? $url : '';
    }

    /**
     * @param array<string, mixed> $section
     * @return array<int, array<string, mixed>>
     */
    private function subsections(array $section): array
    {
        $subsections = $section['subsections'] ?? null;
        if (is_array($subsections) && $subsections !== []) {
            return array_values(array_filter($subsections, 'is_array'));
        }

        return [$section];
    }

    /**
     * @param array<string, mixed> $subsection
     * @return array<int, array<string, mixed>>
     */
    private function buildItems(array $subsection): array
    {
        $products = is_array($subsection['products'] ?? null) ? $subsection['products'] : [];
        $items = [];

        foreach ($products as $productData) {
            if (!is_array($productData) || empty($productData['id'])) {
                continue;
            }

            $item = $this->buildItem($productData);
            if ($item !== null) {
                $items[] = $item;
            }
        }

        return $items;
    }

    /**
     * @param array<string, mixed> $productData
     * @return array<string, mixed>|null
     */
    private function buildItem(array $productData): ?array
    {
        $productId = (int) $productData['id'];
        $product = $productData['catalog_product'] ?? null;
        if (!$product instanceof Product) {
            $product = Product::find($productId);
        }
        if ($product === null) {
            return null;
        }

        $wc = $product->wc();
        $price = (float) wc_get_price_to_display($wc, ['price' => (float) $wc->get_price()]);

        $item = [
            '@type' => 'MenuItem',
            'name' => html_entity_decode($product->name(), ENT_QUOTES | ENT_HTML5),
            'url' => $productData['url'] ?? (string) get_permalink($productId),
            'offers' => [
                '@type' => 'Offer',
                'price' => SchemaPrice::format($price),
                'priceCurrency' => get_woocommerce_currency(),
                'availability' => Availability::fromProduct($wc)->value,
            ],
        ];

        $image = wp_get_attachment_image_url((int) $wc->get_image_id(), 'full');
        if (is_string($image)) {
            $item['image'] = $image;
        }

        $description = $this->showIngredients ? HtmlText::plain((string) ($productData['ingredients'] ?? '')) : '';
        if ($description !== '') {
            $item['description'] = $description;
        }

        $diets = RestrictedDiet::forProduct($productId);
        if ($diets !== []) {
            $item['suitableForDiet'] = $diets;
        }

        return $item;
    }

}
