<?php

declare(strict_types=1);

namespace App\ThirdParty\Seo;

use App\Core\Bootable;
use App\Helpers\HtmlText;
use App\Helpers\ProductArchiveContext;
use App\Product\Product;
use App\Product\ProductTaxonomy;
use App\ServiceArea\AreaHub;
use App\ServiceArea\AreaNarrative;
use App\ServiceArea\ServiceArea;
use App\ServiceArea\ServiceAreaDirectory;
use App\ServiceArea\ShopFacts;
use App\ThirdParty\ACF\PostTypes\PostTypeServiceArea;
use App\ThirdParty\Bundle\Bundle;
use App\ThirdParty\Bundle\BundleHub;

final class Metadata implements Bootable
{
    private const int DESCRIPTION_WORDS = 30;

    private const string CUSTOM_TITLE_META = '_wds_title';

    private const string CUSTOM_DESCRIPTION_META = '_wds_metadesc';

    private const string TITLE_SEPARATOR = ' | ';

    private const int MAX_TITLE_LENGTH = 60;

    private const int MAX_DESCRIPTION_LENGTH = 160;

    private const string ELLIPSIS = '…';

    public function boot(): void
    {
        add_filter('smartcrawl_get_meta_description', [$this, 'description'], 20);
        add_filter('smartcrawl_get_opengraph_description', [$this, 'description'], 20);
        add_filter('smartcrawl_get_twitter_description', [$this, 'description'], 20);
        add_action('wp_head', [$this, 'renderDescription'], 1);
        add_filter('smartcrawl_get_meta_title', [$this, 'title'], 10);
        add_filter('smartcrawl_get_opengraph_title', [$this, 'socialTitle'], 10);
        add_filter('smartcrawl_get_twitter_title', [$this, 'socialTitle'], 10);
        add_filter('document_title_parts', [$this, 'documentTitle'], 10);
    }

    public function title(string $title): string
    {
        $generated = self::generatedTitle();
        if ($generated !== null) {
            return self::branded($generated);
        }

        $suffix = self::TITLE_SEPARATOR . ShopFacts::name();
        $plain = html_entity_decode($title, ENT_QUOTES | ENT_HTML5);
        if (mb_strlen($plain) > self::MAX_TITLE_LENGTH && str_ends_with($plain, $suffix)) {
            return mb_substr($plain, 0, -mb_strlen($suffix));
        }

        return $title;
    }

    public function socialTitle(string $title): string
    {
        if (is_front_page()) {
            return html_entity_decode(wp_get_document_title(), ENT_QUOTES | ENT_HTML5);
        }

        return $this->title($title);
    }

    /**
     * @param array<string, string> $parts
     * @return array<string, string>
     */
    public function documentTitle(array $parts): array
    {
        $generated = self::generatedTitle();
        if ($generated !== null) {
            $parts['title'] = $generated;
        }

        return $parts;
    }

    public function description(string $description): string
    {
        $product = self::product();
        if ($product !== null && !self::hasCustomMeta($product->id(), self::CUSTOM_DESCRIPTION_META)) {
            return self::productDescription($product);
        }

        if (trim($description) !== '') {
            return $description;
        }

        return self::fallback();
    }

    public static function postDescription(\WP_Post $post): string
    {
        $custom = self::clean((string) get_post_meta($post->ID, self::CUSTOM_DESCRIPTION_META, true));

        return $custom !== '' ? $custom : HtmlText::excerpt($post, self::DESCRIPTION_WORDS);
    }

    public function renderDescription(): void
    {
        if (defined('SMARTCRAWL_VERSION')) {
            return;
        }

        $description = self::fallback();
        if ($description !== '') {
            echo '<meta name="description" content="' . esc_attr($description) . '" />' . "\n";
        }
    }

    private static function branded(string $title): string
    {
        $branded = $title . self::TITLE_SEPARATOR . ShopFacts::name();

        return mb_strlen($branded) <= self::MAX_TITLE_LENGTH ? $branded : $title;
    }

    private static function generatedTitle(): ?string
    {
        if (is_404()) {
            return __('Pagina niet gevonden', 'minomarkt');
        }

        if (is_search()) {
            return sprintf(__('Zoekresultaten voor “%s”', 'minomarkt'), get_search_query(false));
        }

        if (is_post_type_archive(PostTypeServiceArea::$postTypeName)) {
            return AreaHub::documentTitle();
        }

        if (BundleHub::isCurrent()) {
            return BundleHub::documentTitle();
        }

        $product = self::product();
        if ($product !== null) {
            return self::hasCustomMeta($product->id(), self::CUSTOM_TITLE_META)
                ? null
                : sprintf(__('%1$s bestellen in %2$s', 'minomarkt'), HtmlText::plain($product->name()), ShopFacts::city());
        }

        $area = self::serviceArea();
        if ($area === null || self::hasCustomMeta($area->id, self::CUSTOM_TITLE_META)) {
            return null;
        }

        return (new AreaNarrative($area))->documentTitle();
    }

    private static function hasCustomMeta(int $postId, string $key): bool
    {
        return trim((string) get_post_meta($postId, $key, true)) !== '';
    }

    private static function product(): ?Product
    {
        return function_exists('is_product') && is_product() ? Product::find(get_queried_object_id()) : null;
    }

    private static function productDescription(Product $product): string
    {
        $wc = $product->wc();
        $name = HtmlText::plain($product->name());
        $pickup = sprintf(
            __('Bestel online bij %1$s in %2$s, %3$s en haal je eten op.', 'minomarkt'),
            ShopFacts::name(),
            ShopFacts::locality(),
            ShopFacts::city(),
        );
        $summary = HtmlText::plain((string) ($wc->get_short_description() ?: $wc->get_description()));
        if ($summary === '') {
            return $name . '. ' . $pickup;
        }

        $room = self::MAX_DESCRIPTION_LENGTH - mb_strlen($name . '. ' . ' ' . $pickup);

        return $name . '. ' . self::sentence(self::fit($summary, $room)) . ' ' . $pickup;
    }

    private static function fit(string $text, int $length): string
    {
        if (mb_strlen($text) <= $length) {
            return $text;
        }

        $cut = mb_substr($text, 0, max(0, $length - mb_strlen(self::ELLIPSIS)));
        $space = mb_strrpos($cut, ' ');

        return rtrim($space === false ? $cut : mb_substr($cut, 0, $space), ' ,;:') . self::ELLIPSIS;
    }

    private static function sentence(string $text): string
    {
        return preg_match('/[.!?…]$/u', $text) === 1 ? $text : $text . '.';
    }

    private static function serviceArea(): ?ServiceArea
    {
        return is_singular(PostTypeServiceArea::$postTypeName) ? ServiceAreaDirectory::find(get_queried_object_id()) : null;
    }

    private static function fallback(): string
    {
        if (is_404() || is_search()) {
            return '';
        }

        if (is_post_type_archive(PostTypeServiceArea::$postTypeName)) {
            return AreaHub::metaDescription();
        }

        if (BundleHub::isCurrent()) {
            return BundleHub::metaDescription();
        }

        $area = self::serviceArea();
        if ($area !== null) {
            return (new AreaNarrative($area))->metaDescription();
        }

        $term = ProductArchiveContext::term();
        if ($term !== null && ProductTaxonomy::tryFrom($term->taxonomy)?->indexable()) {
            $description = self::clean(ProductArchiveContext::description() ?? '');

            return $description !== '' ? $description : self::clean($term->name);
        }

        $product = self::product();
        if ($product !== null) {
            return self::productDescription($product);
        }

        if (is_singular(Bundle::POST_TYPE)) {
            $bundle = Bundle::find(get_queried_object_id());
            if ($bundle !== null) {
                $description = self::clean($bundle->description);
                if ($description !== '') {
                    return $description;
                }

                $items = [];
                foreach ($bundle->items as $item) {
                    $product = Product::find($item->productId);
                    if ($product !== null) {
                        $items[] = $item->quantity . ' × ' . $product->name();
                    }
                }

                return self::clean($bundle->title . ($items !== [] ? ': ' . implode(', ', $items) : ''));
            }
        }

        return '';
    }

    private static function clean(string $value): string
    {
        return wp_trim_words(HtmlText::plain($value), self::DESCRIPTION_WORDS, '…');
    }
}
