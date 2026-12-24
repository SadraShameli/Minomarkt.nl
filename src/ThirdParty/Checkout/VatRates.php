<?php

declare(strict_types=1);

namespace App\ThirdParty\Checkout;

use App\Core\Config\ShopSwitch;

final class VatRates
{
    public function __construct()
    {
        add_action('after_switch_theme', [$this, 'ensureTaxClasses']);
        add_filter('woocommerce_product_get_tax_class', [$this, 'defaultFoodClass'], 10, 2);
        add_action('admin_notices', [$this, 'maybeNotifyMissingTaxClass']);
    }

    public function ensureTaxClasses(): void
    {
        if (!class_exists('WC_Tax')) {
            return;
        }

        self::installRates();

        update_option('woocommerce_calc_taxes', ShopSwitch::On->value, false);
        update_option('woocommerce_prices_include_tax', ShopSwitch::On->value, false);
        update_option('woocommerce_tax_display_shop', 'incl', false);
        update_option('woocommerce_tax_display_cart', 'incl', false);
    }

    public static function installRates(): void
    {
        foreach (TaxClass::cases() as $class) {
            $known = [...\WC_Tax::get_tax_classes(), ...\WC_Tax::get_tax_class_slugs()];
            if ($class !== TaxClass::Standard && array_intersect([$class->className(), $class->value], $known) === []) {
                $created = \WC_Tax::create_tax_class($class->className(), $class->value);
                if (is_wp_error($created)) {
                    throw new \RuntimeException($created->get_error_message());
                }
            }
            self::ensureRate($class);
        }
    }

    /**
     * @param string $taxClass
     * @param \WC_Product $product
     */
    public function defaultFoodClass(string $taxClass, $product): string
    {
        if ($taxClass !== '') {
            return $taxClass;
        }

        return TaxClass::Food->value;
    }

    public function maybeNotifyMissingTaxClass(): void
    {
        if (!current_user_can('manage_woocommerce') || !function_exists('wc_get_products')) {
            return;
        }

        $screen = function_exists('get_current_screen') ? get_current_screen() : null;
        if ($screen && $screen->id !== 'dashboard') {
            return;
        }

        $missing = wc_get_products([
            'limit' => 1,
            'return' => 'ids',
            'tax_class' => '__none__',
        ]);

        if (!is_array($missing) || $missing === []) {
            return;
        }

        echo '<div class="notice notice-warning"><p>' . esc_html__(
            'Eén of meer producten hebben geen BTW-klasse. Stel "Food 9%" of "Hoog 21%" in. "Standaard" telt als 9%.',
            'minomarkt',
        ) . '</p></div>';
    }

    private static function ensureRate(TaxClass $class): void
    {
        $rates = \WC_Tax::get_rates_for_tax_class($class->value);
        $existing = is_array($rates) ? array_filter(
            $rates,
            static fn (mixed $rate): bool => $rate instanceof \stdClass && ($rate->tax_rate_country ?? '') === 'NL',
        ) : [];

        if ($existing !== []) {
            return;
        }

        \WC_Tax::_insert_tax_rate([
            'tax_rate_country' => 'NL',
            'tax_rate_state' => '',
            'tax_rate' => number_format($class->rate(), 4, '.', ''),
            'tax_rate_name' => $class->rateName(),
            'tax_rate_priority' => 1,
            'tax_rate_compound' => 0,
            'tax_rate_shipping' => 0,
            'tax_rate_order' => 0,
            'tax_rate_class' => $class->value,
        ]);
    }
}
