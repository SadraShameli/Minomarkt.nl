<?php

declare(strict_types=1);

namespace App\Core;

use App\Consent\ConsentChoice;
use App\Customer\Customer;
use App\Helpers\AllergenConflict;
use App\ThirdParty\Analytics\PageAnalytics;
use App\ThirdParty\Woo\CartCount;
use App\ThirdParty\Woo\FreshCartPages;
use App\ThirdParty\Woo\ProductOptions\OptionTexts;

final class Localize implements Bootable
{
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
            ],
            'locale' => str_replace('_', '-', get_locale()),
            'pageType' => StorefrontPage::current()->value,
            'currency' => $this->currency(),
            'wishlistIds' => Customer::current()?->wishlist()->productIds ?? [],
            'userAllergenIds' => AllergenConflict::userAllergenIds(),
            'allergenNames' => AllergenConflict::userAllergenNames(),
            'i18n' => $this->i18n(),
            'analytics' => PageAnalytics::current()->toArray(),
            'cart' => ['countCookie' => CartCount::COOKIE, 'hashCookie' => CartCount::HASH_COOKIE, 'pages' => FreshCartPages::addresses()],
            'consent' => ['cookie' => ConsentChoice::COOKIE, 'mapCookie' => ConsentChoice::MAP_COOKIE, 'version' => (string) ConsentChoice::VERSION, 'separator' => ConsentChoice::SEPARATOR],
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

    /**
     * @return array<string, string|array<string, string>>
     */
    private function i18n(): array
    {
        return [
            'cartAdded' => __('Toegevoegd aan winkelmandje', 'minomarkt'),
            'cartUpdated' => __('Winkelmandje bijgewerkt', 'minomarkt'),
            'couponMissing' => __('Voer een kortingscode in.', 'minomarkt'),
            'error' => __('Er ging iets mis. Probeer het opnieuw.', 'minomarkt'),
            'optionAllergens' => __('Bevat %s', 'minomarkt'),
            'optionMissing' => OptionTexts::choose(),
            'optionTooFewMany' => OptionTexts::tooFew(2),
            'optionTooFewOne' => OptionTexts::tooFew(1),
            'optionTooManyMany' => OptionTexts::tooMany(2),
            'optionTooManyOne' => OptionTexts::tooMany(1),
            'packing' => [
                'busy' => __('Momentje', 'minomarkt'),
                'done' => __('Gelukt', 'minomarkt'),
                'failed' => __('Opnieuw', 'minomarkt'),
                'slow' => __('Nog even', 'minomarkt'),
            ],
            'tooSlow' => __('Dit duurt te lang. Controleer je internet en probeer het opnieuw.', 'minomarkt'),
            'wishlistAdded' => __('Toegevoegd aan verlanglijst', 'minomarkt'),
            'wishlistLogin' => __('Log in om je verlanglijst te gebruiken.', 'minomarkt'),
            'wishlistRemoved' => __('Verwijderd uit verlanglijst', 'minomarkt'),
        ];
    }
}
