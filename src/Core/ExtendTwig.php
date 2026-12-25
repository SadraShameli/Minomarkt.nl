<?php

declare(strict_types=1);

namespace App\Core;

use App\Core\Cache\CacheBackend;
use App\Core\Config\OptionsRepository;
use App\Helpers\AddToCartEligibility;
use App\Helpers\CartSummary;
use App\Helpers\ContactChannels;
use App\Helpers\FooterContext;
use App\Helpers\HeaderBarContext;
use App\Helpers\HtmlText;
use App\Helpers\OrderChoicesContext;
use App\Helpers\PaymentContext;
use App\Helpers\PreorderView;
use App\Core\Feedback\ToastQueue;
use App\Pages\FirstScreen;
use App\Pages\PageTitle;
use App\Pages\NoticeLink;
use App\Pages\PasswordPage;
use App\Photos\LibraryPhoto;
use App\Photos\PhotoSizes;
use App\Schema\PageTrail;
use App\Search\SearchRequest;
use App\Shop\ShopFacts;
use App\ThirdParty\Algolia\AlgoliaBrowserConfig;
use App\ThirdParty\ACF\Base\BaseMenu;
use App\ThirdParty\Analytics\Ga4Item;
use App\ThirdParty\Woo\CartCount;
use App\Forms\SiteForm;
use Timber\Timber;
use Twig\Environment;
use Twig\TwigFilter;
use Twig\TwigFunction;
use Twig\TwigTest;

final class ExtendTwig implements Bootable
{
    private const COMPILE_CACHE_DIRECTORY = '/cache/timber';

    /** @var array<string, string> */
    private static array $drawings = [];

    public function __construct(
        private readonly OptionsRepository $options,
        private readonly ToastQueue $toasts,
        private readonly FirstScreen $firstScreen = new FirstScreen(),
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
        $options['cache'] = CacheBackend::isCacheDisabled() ? false : WP_CONTENT_DIR . self::COMPILE_CACHE_DIRECTORY;
        $options['auto_reload'] = true;

        return $options;
    }

    /**
     * @param array<string, mixed> $context
     * @return array<string, mixed>
     */
    public function addToContext(array $context): array
    {
        $context['menus'] = BaseMenu::getMenus();
        $context['options'] = $this->options->raw();
        $context['cart'] = $this->cartSummary();
        $context['accountUrl'] = $this->resolveAccountUrl();
        $context['isLoggedIn'] = is_user_logged_in();
        $context['siteName'] = HtmlText::plain((string) get_bloginfo('name'));
        $context['search'] = [
            'url' => home_url('/'),
            'param' => SearchRequest::KEYWORD_PARAM,
            'query' => SearchRequest::keyword(),
            'placeholder' => __('Waar ben je naar op zoek?', 'minomarkt'),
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
        $twig->addFunction(new TwigFunction('cart_count_cookie', static fn (): string => CartCount::COOKIE));
        $twig->addFunction(new TwigFunction('cart_count_script', CartCount::script(...)));
        $twig->addFunction(new TwigFunction('header_bar_context', [HeaderBarContext::class, 'build']));
        $twig->addFunction(new TwigFunction('footer_context', [FooterContext::class, 'build']));
        $twig->addFunction(new TwigFunction('order_bar_choices', [OrderChoicesContext::class, 'forOrderBar']));
        $twig->addFunction(new TwigFunction('fetch_svg', [$this, 'fetchSvg']));
        $twig->addFunction(new TwigFunction('get_link_directions', [$this, 'getLinkDirections']));
        $twig->addFunction(new TwigFunction('can_add_to_cart', [$this, 'canAddToCart']));
        $twig->addFunction(new TwigFunction('mino_payment_context', [$this, 'getPaymentContext']));
        $twig->addFunction(new TwigFunction('mino_preorder', [$this, 'getPreorder']));
        $twig->addFunction(new TwigFunction('mino_site_form', SiteForm::find(...)));
        $twig->addFunction(new TwigFunction('page_toasts', $this->toasts->release(...)));
        $twig->addFunction(new TwigFunction('page_trail', PageTrail::links(...)));
        $twig->addFunction(new TwigFunction('page_title', PageTitle::of(...)));
        $twig->addFunction(new TwigFunction('first_screen_beat', $this->firstScreen->beatOf(...)));
        $twig->addFunction(new TwigFunction('password_page', PasswordPage::current(...)));
        $twig->addFunction(new TwigFunction('notice_links', NoticeLink::all(...)));
        $twig->addFunction(new TwigFunction('contact_url', ContactChannels::contactUrl(...)));
        $twig->addFunction(new TwigFunction('photo', LibraryPhoto::of(...)));
        $twig->addFunction(new TwigFunction('photo_sizes', PhotoSizes::of(...)));
        $twig->addFunction(new TwigFunction('mino_analytics_item', [$this, 'getAnalyticsItem']));

        $twig->addFilter(new TwigFilter('whole_email_word', HtmlText::withWholeEmailWord(...)));
        $twig->addTest(new TwigTest('array', [&$this, 'isArray']));

        return $twig;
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

    public static function fetchSvg(mixed $filename): string
    {
        if (empty($filename)) {
            return '';
        }

        return self::$drawings[(string) $filename] ??= self::readSvg((string) $filename);
    }

    private static function readSvg(string $filename): string
    {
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

    public function getLinkDirections(): string
    {
        return ShopFacts::directionsUrl();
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
