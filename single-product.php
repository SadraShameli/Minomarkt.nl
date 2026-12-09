<?php

use App\Core\Cache\EdgeCacheTag;
use App\Core\Config\OptionsRepository;
use App\Helpers\BundleContext;
use App\Helpers\Button;
use App\Helpers\ButtonType;
use App\Helpers\ProductReviewsContext;
use App\Helpers\RelatedProducts;
use App\Product\IngredientTerms;
use App\Product\ProductLabel;
use App\ServiceArea\ShopFacts;
use App\ThirdParty\Bundle\Bundle;
use App\ThirdParty\Bundle\BundleHub;
use App\ThirdParty\Woo\QuickViewProduct;
use Timber\Timber;

defined('ABSPATH') || exit;

$context = Timber::context();
$context['fields'] = get_fields();

$postID  = get_the_ID() ?: 0;
$product = wc_get_product($postID);

$context['product'] = $product;

if ($product) {
    $images = [];

    $featuredId = $product->get_image_id();
    if ($featuredId) {
        $images[] = Timber::get_image($featuredId);
    }

    foreach ($product->get_gallery_image_ids() as $galleryId) {
        $images[] = Timber::get_image($galleryId);
    }

    $ingredientTerms = wp_get_post_terms($postID, 'ingredient', ['fields' => 'all']);

    $context['productImages']      = array_filter($images);
    $context['productCategories']  = wp_get_post_terms($postID, 'product_cat') ?: [];
    $context['productIngredients'] = !is_wp_error($ingredientTerms) ? IngredientTerms::sortByParentOrder($ingredientTerms) : [];
    $quickView = new QuickViewProduct($product);
    $context['quickView'] = $quickView;
    $context['productAllergens'] = $quickView->allergens;
    $context['productToppings']      = wp_get_post_terms($postID, 'topping') ?: [];
    $context['productLabels']        = ProductLabel::forProduct($postID);

    $context['allergenConflictNames'] = $quickView->conflictNames;
    $context['productReviews']        = ProductReviewsContext::build($product);
} else {
    $context['productImages']      = [];
    $context['productCategories']  = [];
    $context['productIngredients'] = [];
    $context['productAllergens']    = [];
    $context['productToppings']     = [];
    $context['productLabels']       = [];
    $context['allergenConflictNames'] = [];
    $context['productReviews']        = null;
}

$context['productBundles'] = array_map(
    static fn (Bundle $bundle): array => BundleContext::build($bundle),
    Bundle::containingProduct($postID),
);
$context['bundleHubButton'] = BundleHub::button();

$context['relatedCards'] = RelatedProducts::cards($postID);
$context['relatedTitle']    = get_field('fallbacks_fallback_related_title', $postID) ?: __('Gerelateerde producten', 'minomarkt');
$context['relatedText']     = get_field('fallbacks_fallback_related_text', $postID);
$relatedButton              = get_field('fallbacks_fallback_related_link', $postID);
$context['relatedButton']   = is_array($relatedButton) && !empty($relatedButton['link'])
    ? $relatedButton
    : (new Button(__('Bekijk alle gerechten', 'minomarkt'), ShopFacts::shopUrl(), ButtonType::Link))->toContext();

if (post_password_required($context['post']->ID)) {
    Timber::render('password.twig', $context);
} else {
    if (isset($quickView) && $product instanceof WC_Product && $product->get_price_html() !== '' && OptionsRepository::instance()->shopping()->isShoppingEnabled()) {
        $context['buyFormUntil'] = EdgeCacheTag::tagBuyForm($quickView->preorderDeadline());
    }
    Timber::render(['single/single-product.twig'], $context);
}
