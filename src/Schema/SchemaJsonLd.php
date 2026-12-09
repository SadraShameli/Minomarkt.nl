<?php

declare(strict_types=1);

namespace App\Schema;

use App\Core\Bootable;
use App\Core\Config\OptionsRepository;
use App\ThirdParty\ACF\PostTypes\PostTypeKnowledgeBase;
use App\Product\Product;
use App\ServiceArea\ServiceAreaDirectory;
use App\ThirdParty\ACF\Blocks\BlockMenuBook;
use App\ThirdParty\ACF\PostTypes\PostTypeServiceArea;
use App\ThirdParty\Bundle\Bundle;
use App\ThirdParty\Woo\ProductOptions\ProductOptions;
use App\ThirdParty\Bundle\BundleHub;

final class SchemaJsonLd implements Bootable
{
    public function __construct(
        private readonly OptionsRepository $options = new OptionsRepository(),
    ) {
    }

    public function boot(): void
    {
        add_action('wp_head', [$this, 'render'], 60);
    }

    public function render(): void
    {
        $graph = $this->graph();
        if ($graph === []) {
            return;
        }

        $json = wp_json_encode(['@context' => 'https://schema.org', '@graph' => $graph], JSON_HEX_TAG | JSON_HEX_AMP);
        if ($json === false) {
            return;
        }

        printf("<script type=\"application/ld+json\">%s</script>\n", $json);
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    private function graph(): array
    {
        if (is_product()) {
            return $this->productGraph();
        }

        if (is_singular(Bundle::POST_TYPE)) {
            return $this->bundleGraph();
        }

        if (is_singular(PostTypeServiceArea::$postTypeName)) {
            return $this->serviceAreaGraph();
        }

        if (is_post_type_archive(PostTypeServiceArea::$postTypeName)) {
            return $this->withBreadcrumb(
                [$this->restaurant()],
                BreadcrumbSchema::forArchive(ArchiveCrumb::forPostType(PostTypeServiceArea::$postTypeName)),
            );
        }

        if (BundleHub::isCurrent()) {
            return $this->withBreadcrumb(
                [$this->restaurant()],
                BreadcrumbSchema::forArchive(ArchiveCrumb::forPostType(Bundle::POST_TYPE)),
            );
        }

        if (is_singular(PostTypeKnowledgeBase::$postTypeName)) {
            $post = get_post();

            return $post instanceof \WP_Post ? $this->withBreadcrumb([(new ArticleSchema($post))->build()], BreadcrumbSchema::forArchivedPost($post)) : [];
        }

        if (is_front_page()) {
            return $this->hasMenuBookBlock() ? [] : [$this->restaurant()];
        }

        if (is_product_taxonomy()) {
            $term = get_queried_object();

            return $term instanceof \WP_Term ? $this->withBreadcrumb([$this->restaurant()], BreadcrumbSchema::forProductTerm($term)) : [];
        }

        if (is_shop()) {
            $shop = get_post(wc_get_page_id('shop'));

            return $shop instanceof \WP_Post ? $this->withBreadcrumb([$this->restaurant()], BreadcrumbSchema::forPage($shop)) : [];
        }

        if (is_page() && !is_cart() && !is_checkout() && !is_account_page()) {
            $page = get_post();

            return $page instanceof \WP_Post ? $this->withBreadcrumb($this->pageGraph($page), BreadcrumbSchema::forPage($page)) : [];
        }

        return [];
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    private function pageGraph(\WP_Post $page): array
    {
        $restaurant = $this->options->restaurant();

        return match (true) {
            $page->ID === $restaurant->storePageId() => [(new StoreSchema($restaurant, $page))->build()],
            $page->ID === $restaurant->cateringPageId() => [(new CateringSchema($page))->build(), $this->restaurant()],
            $this->hasMenuBookBlock() => [],
            default => [$this->restaurant()],
        };
    }

    /**
     * @return array<string, mixed>
     */
    private function restaurant(): array
    {
        return (new RestaurantSchema($this->options->restaurant()))->build();
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    private function serviceAreaGraph(): array
    {
        $post = get_post();
        $area = $post instanceof \WP_Post ? ServiceAreaDirectory::find($post->ID) : null;
        if (!$post instanceof \WP_Post || $area === null) {
            return [];
        }

        $graph = [$this->restaurant(), (new ServiceAreaSchema($area, SchemaNode::Restaurant->id()))->build()];

        return $this->withBreadcrumb($graph, BreadcrumbSchema::forArchivedPost($post));
    }

    /**
     * @param array<int, array<string, mixed>> $graph
     * @return array<int, array<string, mixed>>
     */
    private function withBreadcrumb(array $graph, ?BreadcrumbSchema $schema): array
    {
        $breadcrumb = $schema?->build();
        if ($breadcrumb !== null) {
            $graph[] = $breadcrumb;
        }

        return $graph;
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    private function productGraph(): array
    {
        $product = Product::find((int) get_the_ID());
        if ($product === null) {
            return [];
        }

        return $this->withBreadcrumb([(new ProductSchema($product))->build(), $this->restaurant()], BreadcrumbSchema::forProduct($product->id()));
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    private function bundleGraph(): array
    {
        $bundle = Bundle::find((int) get_the_ID());
        if ($bundle === null) {
            return [];
        }

        $graph = [$this->restaurant()];
        $product = (new BundleSchema($bundle, ProductOptions::registry()))->build();
        if ($product !== null) {
            array_unshift($graph, $product);
        }

        return $this->withBreadcrumb($graph, BreadcrumbSchema::forBundle($bundle));
    }

    private function hasMenuBookBlock(): bool
    {
        $post = get_post();
        if (!$post instanceof \WP_Post) {
            return false;
        }

        return has_block('acf/block-' . BlockMenuBook::$blockName, $post);
    }
}
