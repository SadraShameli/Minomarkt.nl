<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Blocks\MenuBook;

use App\Core\Content\PostStatus;
use App\Core\Content\PostType;
use App\Product\CategoryPlace;
use App\Product\DishCategories;
use App\Product\ProductOrder;
use App\Product\ProductTaxonomy;
use App\Helpers\HtmlText;
use App\ThirdParty\ACF\Blocks\BlockMenuBook;

final class MenuBookCategoryFetcher
{
    public function __construct(
        private readonly MenuBookProductFormatter $formatter = new MenuBookProductFormatter(),
    ) {
    }

    /**
     * @param array<string, mixed> $fields
     * @return array<int, array<string, mixed>>
     */
    public function sectionsFor(array $fields): array
    {
        $manualCategories = $fields['manual_categories'] ?? null;
        if (($fields['selection_mode'] ?? 'automatic') === 'manual' && is_array($manualCategories) && $manualCategories !== []) {
            return $this->shown($this->getManualSections([...array_values($manualCategories), ...$this->unlisted($manualCategories)]));
        }

        return $this->shown($this->getAllSections());
    }

    /**
     * @param array<array-key, mixed> $listed
     * @return list<array<string, mixed>>
     */
    private function unlisted(array $listed): array
    {
        $roots = [];
        foreach ($listed as $row) {
            $chosen = is_array($row) ? $row['category'] ?? 0 : 0;
            $term = get_term((int) (is_array($chosen) ? $chosen[0] ?? 0 : $chosen), ProductTaxonomy::Category->value);
            if ($term instanceof \WP_Term) {
                $roots[] = DishCategories::rootId($term);
            }
        }

        $missing = array_filter(DishCategories::top(), static fn (\WP_Term $category): bool => !in_array($category->term_id, $roots, true));

        return array_map(static fn (\WP_Term $category): array => ['category' => $category->term_id], array_values($missing));
    }

    /**
     * @param array<int, array<string, mixed>> $sections
     * @return array<int, array<string, mixed>>
     */
    private function shown(array $sections): array
    {
        return array_values(array_filter($sections, static function (array $section): bool {
            $category = get_term((int) $section['id'], ProductTaxonomy::Category->value);

            return !$category instanceof \WP_Term || CategoryPlace::Menu->shows($category);
        }));
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    public function sectionsForPage(int $pageId): array
    {
        $post = $pageId > 0 ? get_post($pageId) : null;
        if (!$post instanceof \WP_Post || $post->post_status !== PostStatus::Publish->value) {
            return [];
        }

        $blocks = $this->menuBlocks(new \WP_Block_List(parse_blocks($post->post_content)));
        if (count($blocks) !== 1) {
            return [];
        }

        $data = $blocks[0]->parsed_block['attrs']['data'] ?? null;
        if (!is_array($data)) {
            return [];
        }

        $metaId = 'mino-menu-sections-' . $pageId;
        acf_setup_meta($data, $metaId, true);
        try {
            $fields = get_fields($metaId);

            return is_array($fields) ? $this->sectionsFor($fields) : [];
        } finally {
            acf_reset_meta($metaId);
        }
    }

    /**
     * @return list<\WP_Block>
     */
    private function menuBlocks(\WP_Block_List $blocks): array
    {
        $menus = [];
        foreach ($blocks as $block) {
            if ($block->name === BlockMenuBook::blockTypeName()) {
                $menus[] = $block;
            }
            if ($block->inner_blocks instanceof \WP_Block_List) {
                array_push($menus, ...$this->menuBlocks($block->inner_blocks));
            }
        }

        return $menus;
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    public function getAllSections(): array
    {
        $terms = get_terms([
            'taxonomy' => 'product_cat',
            'hide_empty' => false,
            'parent' => 0,
        ]);

        if (is_wp_error($terms) || empty($terms)) {
            return [];
        }

        $sections = [];
        foreach ($terms as $term) {
            $sections[] = $this->buildSectionData($term);
        }

        usort($sections, static fn (array $a, array $b): int => $a['order'] <=> $b['order']);

        return $sections;
    }

    /**
     * @param array<int, array<string, mixed>> $manualCategories
     * @return array<int, array<string, mixed>>
     */
    public function getManualSections(array $manualCategories): array
    {
        $sections = [];

        foreach ($manualCategories as $index => $categoryData) {
            if (empty($categoryData['category'])) {
                continue;
            }

            $categoryId = is_array($categoryData['category']) ? $categoryData['category'][0] : $categoryData['category'];
            $term = get_term($categoryId, 'product_cat');
            if (is_wp_error($term) || !$term instanceof \WP_Term) {
                continue;
            }

            $selectedProductIds = $categoryData['products'] ?? [];
            if (empty($selectedProductIds)) {
                $productIds = $this->fetchProductIdsByCategory((int) $term->term_id);
            } else {
                $productIds = is_array($selectedProductIds) ? $selectedProductIds : [$selectedProductIds];
            }

            if (empty($productIds)) {
                continue;
            }

            $sizeGroupId = !empty($categoryData['header_column']) ? (int) $categoryData['header_column'] : null;
            $metaGroupIds = !empty($categoryData['meta_group']) ? array_map('intval', (array) $categoryData['meta_group']) : [];

            $productData = $this->formatter->buildProductData($productIds, $sizeGroupId);
            if (empty($productData)) {
                continue;
            }

            $imageId = get_term_meta($term->term_id, 'thumbnail_id', true);
            $termOrder = (int) (get_term_meta($term->term_id, 'order', true) ?: $index);
            $isTall = (bool) ($categoryData['is_tall'] ?? false);
            $metaOptions = $this->formatter->resolveMetaOptions($metaGroupIds);

            $subsection = [
                'id' => $term->term_id,
                'name' => $term->name,
                'slug' => $term->slug,
                'url' => $this->categoryUrl($term),
                'description' => HtmlText::plain($term->description),
                'order' => $termOrder,
                'image' => $imageId ?: null,
                'meta_options' => $metaOptions,
                'products' => $productData,
                'sizes' => $this->formatter->sizeColumns($productData),
            ];

            if ($term->parent === 0) {
                $this->ensureSection($sections, $term, $termOrder, $isTall, hasChildren: false);
                $sections[$term->term_id]['subsections'][] = $subsection;

                continue;
            }

            $parent = get_term($term->parent, 'product_cat');
            if (is_wp_error($parent) || !$parent instanceof \WP_Term) {
                continue;
            }

            $this->ensureSection(
                $sections,
                $parent,
                (int) (get_term_meta($parent->term_id, 'order', true) ?: 0),
                $isTall,
                hasChildren: true,
            );
            $sections[$parent->term_id]['subsections'][] = $subsection;
        }

        foreach (array_keys($sections) as $key) {
            usort(
                $sections[$key]['subsections'],
                static fn (array $a, array $b): int => $a['order'] <=> $b['order'],
            );
        }

        usort($sections, static fn (array $a, array $b): int => $a['order'] <=> $b['order']);

        return $sections;
    }

    /**
     * @return array<string, mixed>
     */
    private function buildSectionData(\WP_Term $sectionTerm): array
    {
        $subsections = get_terms([
            'taxonomy' => 'product_cat',
            'hide_empty' => true,
            'parent' => $sectionTerm->term_id,
        ]);

        $subsectionData = [];
        $hasChildren = false;
        $representedIds = [];

        if (!is_wp_error($subsections) && !empty($subsections)) {
            $hasChildren = true;
            foreach ($subsections as $subsectionTerm) {
                $subsection = $this->buildSubsectionData($subsectionTerm);
                foreach ($subsection['products'] as $product) {
                    $representedIds[] = (int) $product['id'];
                }
                $subsectionData[] = $subsection;
            }

            usort($subsectionData, static fn (array $a, array $b): int => $a['order'] <=> $b['order']);
        }

        $directSubsection = $this->buildSubsectionData($sectionTerm, includeChildren: false, excludedIds: $representedIds);
        if (!empty($directSubsection['products'])) {
            array_unshift($subsectionData, $directSubsection);
        }

        $isTallMeta = get_term_meta($sectionTerm->term_id, 'is_tall', true);
        $isTall = $isTallMeta === '1' || $isTallMeta === true;

        return [
            'id' => $sectionTerm->term_id,
            'name' => $sectionTerm->name,
            'slug' => $sectionTerm->slug,
            'anchor' => MenuSectionLink::anchorFor($sectionTerm->slug),
            'url' => $this->categoryUrl($sectionTerm),
            'description' => HtmlText::plain($sectionTerm->description),
            'order' => (int) (get_term_meta($sectionTerm->term_id, 'order', true) ?: 0),
            'has_children' => $hasChildren,
            'is_tall' => $isTall,
            'subsections' => $subsectionData,
        ];
    }

    /**
     * @param list<int> $excludedIds
     * @return array<string, mixed>
     */
    private function buildSubsectionData(\WP_Term $subsectionTerm, bool $includeChildren = true, array $excludedIds = []): array
    {
        $products = get_posts([
            'post_type' => PostType::Product->value,
            'posts_per_page' => -1,
            'post_status' => PostStatus::Publish->value,
            'post__not_in' => $excludedIds,
            'tax_query' => [
                [
                    'taxonomy' => 'product_cat',
                    'field' => 'term_id',
                    'terms' => $subsectionTerm->term_id,
                    'include_children' => $includeChildren,
                ],
            ],
            'orderby' => ProductOrder::query(),
            'order' => 'ASC',
        ]);

        $productIds = array_map(static fn (\WP_Post $product): int => $product->ID, $products);
        $imageId = get_term_meta($subsectionTerm->term_id, 'thumbnail_id', true);
        $productData = $this->formatter->buildProductData($productIds);

        return [
            'id' => $subsectionTerm->term_id,
            'name' => $subsectionTerm->name,
            'slug' => $subsectionTerm->slug,
            'url' => $this->categoryUrl($subsectionTerm),
            'description' => HtmlText::plain($subsectionTerm->description),
            'order' => (int) (get_term_meta($subsectionTerm->term_id, 'order', true) ?: 0),
            'image' => $imageId ?: null,
            'products' => $productData,
            'sizes' => $this->formatter->sizeColumns($productData),
        ];
    }

    /**
     * @return array<int>
     */
    private function fetchProductIdsByCategory(int $termId): array
    {
        $products = get_posts([
            'post_type' => PostType::Product->value,
            'posts_per_page' => -1,
            'post_status' => PostStatus::Publish->value,
            'fields' => 'ids',
            'tax_query' => [
                [
                    'taxonomy' => 'product_cat',
                    'field' => 'term_id',
                    'terms' => $termId,
                ],
            ],
            'orderby' => ProductOrder::query(),
            'order' => 'ASC',
        ]);

        return array_map('intval', $products);
    }

    /**
     * @param array<int, array<string, mixed>> $sections
     */
    private function ensureSection(array &$sections, \WP_Term $term, int $order, bool $isTall, bool $hasChildren): void
    {
        if (isset($sections[$term->term_id])) {
            return;
        }

        $sections[$term->term_id] = [
            'id' => $term->term_id,
            'name' => $term->name,
            'slug' => $term->slug,
            'anchor' => MenuSectionLink::anchorFor($term->slug),
            'url' => $this->categoryUrl($term),
            'description' => HtmlText::plain($term->description),
            'order' => $order,
            'has_children' => $hasChildren,
            'is_tall' => $isTall,
            'subsections' => [],
        ];
    }

    private function categoryUrl(\WP_Term $term): string
    {
        $url = get_term_link($term);

        return is_string($url) ? $url : '';
    }
}
