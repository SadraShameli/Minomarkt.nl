<?php

declare(strict_types=1);

namespace App\Shop;

enum PriceSetting: string
{
    case CalculateTaxes = 'woocommerce_calc_taxes';
    case Currency = 'woocommerce_currency';
    case CurrencyPosition = 'woocommerce_currency_pos';
    case CustomerAddress = 'woocommerce_default_customer_address';
    case Country = 'woocommerce_default_country';
    case DecimalSeparator = 'woocommerce_price_decimal_sep';
    case Decimals = 'woocommerce_price_num_decimals';
    case IncludesTax = 'woocommerce_prices_include_tax';
    case Suffix = 'woocommerce_price_display_suffix';
    case TaxBase = 'woocommerce_tax_based_on';
    case TaxDisplay = 'woocommerce_tax_display_shop';
    case TaxRounding = 'woocommerce_tax_round_at_subtotal';
    case ThousandSeparator = 'woocommerce_price_thousand_sep';

    /**
     * @return array<string, mixed>
     */
    public static function current(): array
    {
        $names = array_column(self::cases(), 'value');

        return array_combine($names, array_map(static fn (string $name): mixed => get_option($name), $names));
    }
}
