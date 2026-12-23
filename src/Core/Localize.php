<?php

declare(strict_types=1);

namespace App\Core;

use App\Consent\ConsentChoice;
use App\Core\Config\OptionsRepository;
use App\Customer\Customer;
use App\Helpers\AllergenConflict;
use App\Helpers\CartSummary;
use App\ThirdParty\Analytics\PageAnalytics;

final class Localize implements Bootable
{
    public function __construct(
        private readonly OptionsRepository $options = new OptionsRepository(),
    ) {
    }

    public function boot(): void
    {
        add_action('enqueue_block_assets', [$this, 'emit'], 20);
    }

    public function emit(): void
    {
        if (!wp_script_is(Enqueues::APP_SCRIPT_HANDLE, 'enqueued')) {
            return;
        }

        $data = [
            'ajaxUrl' => admin_url('admin-ajax.php'),
            'restRoot' => esc_url_raw(rest_url('mino/v1/')),
            'nonces' => [
                'mino' => wp_create_nonce('wp_rest'),
                'wcStore' => wp_create_nonce('wc_store_api'),
            ],
            'locale' => str_replace('_', '-', get_locale()),
            'pageType' => StorefrontPage::current()->value,
            'currency' => $this->currency(),
            'isShoppingEnabled' => $this->isShoppingEnabled(),
            'cart' => $this->cart(),
            'wishlistIds' => Customer::current()?->wishlist()->productIds ?? [],
            'recentlyViewedIds' => $this->recentlyViewedIds(),
            'userAllergenIds' => AllergenConflict::userAllergenIds(),
            'allergenNames' => AllergenConflict::userAllergenNames(),
            'i18n' => $this->i18n(),
            'analytics' => PageAnalytics::current()->toArray(),
            'consent' => ['cookie' => ConsentChoice::COOKIE, 'version' => (string) ConsentChoice::VERSION, 'separator' => ConsentChoice::SEPARATOR],
        ];

        wp_add_inline_script(
            Enqueues::APP_SCRIPT_HANDLE,
            sprintf(
                'window.MinoData=%s;',
                wp_json_encode($data, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_HEX_TAG),
            ),
            'before',
        );
    }

    /**
     * @return array{code: string, symbol: string, position: string, decimals: int, decimalSep: string, thousandSep: string}
     */
    private function currency(): array
    {
        if (!function_exists('get_woocommerce_currency')) {
            return [
                'code' => 'EUR',
                'symbol' => '€',
                'position' => 'left_space',
                'decimals' => 2,
                'decimalSep' => ',',
                'thousandSep' => '.',
            ];
        }

        return [
            'code' => get_woocommerce_currency(),
            'symbol' => html_entity_decode(get_woocommerce_currency_symbol()),
            'position' => get_option('woocommerce_currency_pos', 'left_space'),
            'decimals' => (int) wc_get_price_decimals(),
            'decimalSep' => wc_get_price_decimal_separator(),
            'thousandSep' => wc_get_price_thousand_separator(),
        ];
    }

    private function isShoppingEnabled(): bool
    {
        return $this->options->shopping()->isShoppingEnabled();
    }

    /**
     * @return array{count: int, totalHtml: string}
     */
    private function cart(): array
    {
        $summary = CartSummary::current();

        return ['count' => $summary->count, 'totalHtml' => $summary->subtotalHtml];
    }

    /**
     * @return array<int>
     */
    private function recentlyViewedIds(): array
    {
        $userId = get_current_user_id();
        if ($userId === 0) {
            return [];
        }

        $ids = get_user_meta($userId, '_mino_recently_viewed', true);

        return is_array($ids) ? array_values(array_map('intval', $ids)) : [];
    }

    /**
     * @return array<string, string>
     */
    private function i18n(): array
    {
        return [
            'addToCart' => __('In winkelmandje', 'minomarkt'),
            'added' => __('Toegevoegd', 'minomarkt'),
            'remove' => __('Verwijderen', 'minomarkt'),
            'cartUpdated' => __('Winkelmandje bijgewerkt', 'minomarkt'),
            'error' => __('Er ging iets mis. Probeer het opnieuw.', 'minomarkt'),
            'loading' => __('Laden…', 'minomarkt'),
            'outOfStock' => __('Niet op voorraad', 'minomarkt'),
            'lowStock' => __('Bijna op', 'minomarkt'),
            'inStock' => __('Op voorraad', 'minomarkt'),
            'searchPlaceholder' => __('Waar ben je naar op zoek?', 'minomarkt'),
            'searchNoResults' => __('Geen resultaten gevonden', 'minomarkt'),
            'wishlistAdded' => __('Toegevoegd aan verlanglijst', 'minomarkt'),
            'wishlistRemoved' => __('Verwijderd uit verlanglijst', 'minomarkt'),
        ];
    }
}
