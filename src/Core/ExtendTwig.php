<?php

declare(strict_types=1);

namespace App\Core;

use App\Core\Config\OptionsRepository;
use App\Helpers\AddToCartEligibility;
use App\Helpers\CartContext;
use App\Helpers\CartSummary;
use App\Helpers\CheckoutContext;
use App\Helpers\FooterContext;
use App\Helpers\HeaderBarContext;
use App\Helpers\HtmlText;
use App\Helpers\NavigationOverview;
use App\Helpers\NavigationPanelContext;
use App\Helpers\OrderChoicesContext;
use App\Helpers\PaymentContext;
use App\Helpers\PreorderView;
use App\Helpers\ResponsiveLogo;
use App\Core\Feedback\ToastQueue;
use App\Product\ProductRating;
use App\Schema\DayOfWeek;
use App\Search\SearchRequest;
use App\ThirdParty\Algolia\AlgoliaBrowserConfig;
use App\ThirdParty\ACF\Base\BaseMenu;
use App\ThirdParty\Analytics\Ga4Item;
use App\ThirdParty\Facet\FacetSelectedChoices;
use Timber\Timber;
use Twig\Environment;
use Twig\TwigFunction;
use Twig\TwigTest;

final class ExtendTwig implements Bootable
{
    private const COMPILE_CACHE_DIRECTORY = '/cache/timber';

    public function __construct(
        private readonly OptionsRepository $options,
        private readonly ToastQueue $toasts,
    ) {
    }

    public function boot(): void
    {
        Timber::init();

        add_filter('timber/context', [$this, 'addToContext']);
        add_filter('timber/twig', [$this, 'addToTwig']);
        add_filter('timber/twig/environment/options', [$this, 'configureEnvironment']);
    }

    /**
     * @param array<string, mixed> $options
     * @return array<string, mixed>
     */
    public function configureEnvironment(array $options): array
    {
        $options['cache'] = WP_CONTENT_DIR . self::COMPILE_CACHE_DIRECTORY;
        $options['auto_reload'] = true;

        return $options;
    }

    /**
     * @param array<string, mixed> $context
     * @return array<string, mixed>
     */
    public function addToContext(array $context): array
    {
        $context['menu'] = Timber::get_menu();
        $context['menus'] = BaseMenu::getMenus();
        $context['options'] = $this->options->raw();
        $context['cart'] = $this->cartSummary();
        $context['accountUrl'] = $this->resolveAccountUrl();
        $context['isLoggedIn'] = is_user_logged_in();
        $context['toasts'] = $this->toasts->all();
        $context['deliveryUrl'] = $this->options->restaurant()->deliveryUrl();
        $context['currentDay'] = DayOfWeek::today()->dutchKey();
        $context['showsHeaderBar'] = StorefrontPage::showsHeaderBar();
        $context['siteName'] = HtmlText::plain((string) get_bloginfo('name'));
        $context['search'] = [
            'url' => home_url('/'),
            'param' => SearchRequest::KEYWORD_PARAM,
            'query' => SearchRequest::keyword(),
            'placeholder' => __('Waar ben je op zoek naar?', 'minomarkt'),
            'suggestions' => AlgoliaBrowserConfig::current(),
        ];

        return $context;
    }

    /**
     * @return array{count: int, totalHtml: string}
     */
    private function cartSummary(): array
    {
        $summary = CartSummary::current();

        return ['count' => $summary->count, 'totalHtml' => $summary->subtotalHtml];
    }

    private function resolveAccountUrl(): string
    {
        if (function_exists('wc_get_page_permalink')) {
            return (string) wc_get_page_permalink('myaccount');
        }

        return home_url('/');
    }

    public function addToTwig(Environment $twig): Environment
    {
        $twig->addFunction(new TwigFunction('cs', [$this, 'classNames']));
        $twig->addFunction(new TwigFunction('navigation_overview_label', [NavigationOverview::class, 'label']));
        $twig->addFunction(new TwigFunction('navigation_panel', [NavigationPanelContext::class, 'build']));
        $twig->addFunction(new TwigFunction('header_bar_context', [HeaderBarContext::class, 'build']));
        $twig->addFunction(new TwigFunction('footer_context', [FooterContext::class, 'build']));
        $twig->addFunction(new TwigFunction('order_choices', [OrderChoicesContext::class, 'build']));
        $twig->addFunction(new TwigFunction('order_bar_choices', [OrderChoicesContext::class, 'forOrderBar']));
        $twig->addFunction(new TwigFunction('get_fields', [$this, 'getFields']));
        $twig->addFunction(new TwigFunction('block_layout', [$this, 'getBlockLayout']));
        $twig->addFunction(new TwigFunction('fetch_svg', [$this, 'fetchSvg']));
        $twig->addFunction(new TwigFunction('facet_selected_choices', [FacetSelectedChoices::class, 'forFacet']));
        $twig->addFunction(new TwigFunction('get_image_focal', [$this, 'getImageFocal']));
        $twig->addFunction(new TwigFunction('responsive_logo', [ResponsiveLogo::class, 'build']));
        $twig->addFunction(new TwigFunction('get_link_directions', [$this, 'getLinkDirections']));
        $twig->addFunction(new TwigFunction('can_add_to_cart', [$this, 'canAddToCart']));
        $twig->addFunction(new TwigFunction('product_rating', [$this, 'productRating']));
        $twig->addFunction(new TwigFunction('mino_cart_context', [$this, 'getCartContext']));
        $twig->addFunction(new TwigFunction('mino_checkout_context', [$this, 'getCheckoutContext']));
        $twig->addFunction(new TwigFunction('mino_payment_context', [$this, 'getPaymentContext']));
        $twig->addFunction(new TwigFunction('mino_preorder', [$this, 'getPreorder']));
        $twig->addFunction(new TwigFunction('mino_analytics_item', [$this, 'getAnalyticsItem']));

        $twig->addTest(new TwigTest('array', [&$this, 'isArray']));

        return $twig;
    }

    /**
     * @return array{items: array<int, array<string, mixed>>, count: int, subtotalHtml: string, subtotalRaw: float, taxLines: array<int, array{label: string, amount: string}>, totalHtml: string, totalRaw: float, isEmpty: bool, crossSells: array<int, \WC_Product>}
     */
    public function getCartContext(): array
    {
        return CartContext::build();
    }

    /**
     * @return array{isEmpty: bool, cart: array<string, mixed>, billingHtml: string, pickupHtml: string, paymentHtml: string, checkoutUrl: string}
     */
    public function getCheckoutContext(): array
    {
        return CheckoutContext::build();
    }

    /**
     * @return array<string, mixed>
     */
    public function getPaymentContext(): array
    {
        return PaymentContext::build();
    }

    public function classNames(): string
    {
        $args = func_get_args();
        $attributes = [];
        $classes = [];

        foreach ($args as $arg) {
            if (is_array($arg)) {
                if (isset($arg['class'])) {
                    $classes[] = $arg['class'];
                    unset($arg['class']);
                }

                if (isset($arg['attributes']) && is_array($arg['attributes'])) {
                    $attributes = array_merge($attributes, $arg['attributes']);
                    unset($arg['attributes']);
                }

                $isConditionalClasses = true;
                foreach ($arg as $key => $value) {
                    if (!is_bool($value) && !is_int($value)) {
                        $isConditionalClasses = false;
                        break;
                    }
                }

                if ($isConditionalClasses) {
                    foreach ($arg as $className => $condition) {
                        if ($condition) {
                            $classes[] = $className;
                        }
                    }
                }
            } else {
                $classes[] = $arg;
            }
        }

        if (!empty($classes)) {
            $attributes['class'] = implode(' ', array_filter($classes));
        }

        $output = [];

        foreach ($attributes as $key => $value) {
            if (!empty($value)) {
                $output[] = $key . '="' . $value . '"';
            }
        }

        return implode(' ', $output);
    }

    /**
     * @return array<string, mixed>|false
     */
    public function getFields(int $id): array|false
    {
        return get_fields($id);
    }

    /**
     * @return array<string, mixed>
     */
    public function getBlockLayout(mixed $layout): array
    {
        if (empty($layout)) {
            return [];
        }

        $classes = [];
        $data = [];

        if (!empty($layout['spacing_top'])) {
            $classes[] = 'block-spacing--top';
        }
        if (!empty($layout['spacing_bottom'])) {
            $classes[] = 'block-spacing--bottom';
        }

        if (!empty($layout['width'])) {
            $classes[] = 'block-width--' . $layout['width'];
        }

        if (!empty($classes)) {
            $data['class'] = implode(' ', $classes);
        }

        if (!empty($layout['anchor'])) {
            $data['attributes']['id'] = str_replace('#', '', trim($layout['anchor']));
        }

        return $data;
    }

    public static function fetchSvg(mixed $filename): string
    {
        if (empty($filename)) {
            return '';
        }

        if ('svg' !== pathinfo($filename, PATHINFO_EXTENSION)) {
            $filename .= '.svg';
        }

        $folders = [
            '/assets/icons/',
        ];

        $svg_path = '';
        foreach ($folders as $folder) {
            $path = get_theme_file_path($folder . $filename);

            if (file_exists($path)) {
                $svg_path = $path;

                break;
            }
        }

        if (empty($svg_path)) {
            return '';
        }

        $svg = file_get_contents($svg_path);

        if (empty($svg)) {
            return '';
        }

        return trim($svg);
    }

    public static function getImageFocal(mixed $focal, bool $inline = true): string
    {
        if (empty($focal['top']) || empty($focal['left'])) {
            return '';
        }

        $top = $focal['top'];
        $left = $focal['left'];

        $output = sprintf(
            'object-position: top %s%% left %s%%;',
            $top,
            $left,
        );

        if ($inline) {
            return 'style="' . $output . '"';
        }

        return $output;
    }

    public function getLinkDirections(): string
    {
        $api = $this->options->api();
        $placeName = $api->googleMapsPlaceName();
        $placeId = $api->googleMapsPlaceId();

        return 'https://google.com/maps/dir/?' . http_build_query([
            'api' => 1,
            'destination' => $placeName !== '' ? $placeName : null,
            'destination_place_id' => $placeId !== '' ? $placeId : null,
        ]);
    }

    public function isArray(mixed $value): bool
    {
        if (is_array($value) && count($value) > 0) {
            return true;
        }

        return false;
    }

    /**
     * @param \WC_Product|mixed $product
     */
    public function canAddToCart(mixed $product): bool
    {
        return AddToCartEligibility::allows($product);
    }

    /**
     * @param \WC_Product|mixed $product
     * @return array{average: float, averageLabel: string, ratingCount: int, reviewCount: int, stars: int, hasRatings: bool, showOnCard: bool}|array{}
     */
    public function productRating(mixed $product): array
    {
        if (!class_exists('WC_Product') || !($product instanceof \WC_Product)) {
            return [];
        }

        return ProductRating::fromProduct($product)->toArray();
    }

    /**
     * @param \WC_Product|mixed $product
     * @return array{pickupLabel: string, orderUntilLabel: string, isOpen: bool, isSoldOut: bool}|null
     */
    public function getPreorder(mixed $product): ?array
    {
        if (!class_exists('WC_Product') || !$product instanceof \WC_Product) {
            return null;
        }

        return PreorderView::forProduct($product)?->toArray();
    }

    /**
     * @param \WC_Product|mixed $product
     * @return array{item_id: string, item_name: string, price: float, quantity: int}|null
     */
    public function getAnalyticsItem(mixed $product): ?array
    {
        if (!class_exists('WC_Product') || !$product instanceof \WC_Product) {
            return null;
        }

        return Ga4Item::fromProduct($product)->toArray();
    }
}
