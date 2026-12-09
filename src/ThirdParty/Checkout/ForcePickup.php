<?php

declare(strict_types=1);

namespace App\ThirdParty\Checkout;

use App\Core\Bootable;

final class ForcePickup implements Bootable
{
    public function boot(): void
    {
        add_filter('woocommerce_shipping_methods', [$this, 'removeAllShippingMethods'], 99);
        add_filter('woocommerce_cart_needs_shipping', '__return_false', 99);
        add_filter('woocommerce_cart_needs_shipping_address', '__return_false', 99);
        add_filter('woocommerce_ship_to_different_address_checked', '__return_false', 99);
        add_filter('woocommerce_cart_ready_to_calc_shipping', '__return_false', 99);
        add_action('woocommerce_checkout_update_order_review', [$this, 'syncBillingToShipping']);
        add_filter('woocommerce_checkout_fields', [$this, 'hideCountryField'], 100);
        add_filter('default_checkout_billing_country', [$this, 'defaultCountry'], 100);
        add_filter('default_checkout_shipping_country', [$this, 'defaultCountry'], 100);
        add_filter('woocommerce_countries_allowed_countries', [$this, 'restrictToNetherlands']);
        add_filter('woocommerce_countries_shipping_countries', [$this, 'restrictToNetherlands']);
    }

    public static function methodLabel(): string
    {
        return __('Afhalen in winkel', 'minomarkt');
    }

    /**
     * @param array<string, array<string, mixed>> $fields
     * @return array<string, array<string, mixed>>
     */
    public function hideCountryField(array $fields): array
    {
        if (isset($fields['billing']['billing_country'])) {
            $fields['billing']['billing_country']['type'] = 'hidden';
            $fields['billing']['billing_country']['default'] = 'NL';
            $fields['billing']['billing_country']['required'] = false;
            $fields['billing']['billing_country']['label'] = '';
            $fields['billing']['billing_country']['class'] = ['hidden'];
        }
        if (isset($fields['shipping']['shipping_country'])) {
            $fields['shipping']['shipping_country']['type'] = 'hidden';
            $fields['shipping']['shipping_country']['default'] = 'NL';
            $fields['shipping']['shipping_country']['required'] = false;
        }

        return $fields;
    }

    public function defaultCountry(): string
    {
        return 'NL';
    }

    /**
     * @param array<string, string> $countries
     * @return array<string, string>
     */
    public function restrictToNetherlands(array $countries): array
    {
        return ['NL' => $countries['NL'] ?? 'Nederland'];
    }

    /**
     * @param array<string, mixed> $methods
     * @return array<string, mixed>
     */
    public function removeAllShippingMethods(array $methods): array
    {
        return [];
    }

    public function syncBillingToShipping(): void
    {
        if (!function_exists('WC')) {
            return;
        }

        $customer = WC()->customer;
        if (!$customer instanceof \WC_Customer) {
            return;
        }

        $customer->set_shipping_first_name($customer->get_billing_first_name());
        $customer->set_shipping_last_name($customer->get_billing_last_name());
        $customer->set_shipping_address_1($customer->get_billing_address_1());
        $customer->set_shipping_address_2($customer->get_billing_address_2());
        $customer->set_shipping_city($customer->get_billing_city());
        $customer->set_shipping_postcode($customer->get_billing_postcode());
        $customer->set_shipping_country($customer->get_billing_country());
        $customer->set_shipping_state($customer->get_billing_state());
    }
}
