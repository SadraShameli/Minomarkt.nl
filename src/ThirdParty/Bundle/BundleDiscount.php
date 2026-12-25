<?php

declare(strict_types=1);

namespace App\ThirdParty\Bundle;

final readonly class BundleDiscount
{
    /**
     * @param array<int, float> $taxes
     */
    public function __construct(
        public string $feeId,
        public string $label,
        public float $gross,
        public array $taxes,
    ) {
    }

    public static function labelFor(string $title): string
    {
        return sprintf(
            __('Pakketkorting: %s', 'minomarkt'),
            $title,
        );
    }

    public static function isLabel(string $label): bool
    {
        return str_starts_with($label, self::labelFor(''));
    }

    public static function fromBundle(Bundle $bundle, string $label, ?\WC_Customer $customer): self
    {
        $baseTotal = $bundle->baseTotal();
        $gross = round($bundle->savingsOn($baseTotal), wc_get_price_decimals());
        $calculateTax = wc_tax_enabled() && !($customer !== null && $customer->get_is_vat_exempt());

        $taxes = [];
        if ($calculateTax && $gross > 0 && $baseTotal > 0) {
            foreach ($bundle->items as $item) {
                $product = wc_get_product($item->productId);
                if (!$product instanceof \WC_Product || !$product->is_taxable()) {
                    continue;
                }

                $share = $gross * ((float) $product->get_price() * $item->quantity) / $baseTotal;
                $rates = \WC_Tax::get_rates($product->get_tax_class(), $customer);
                foreach (\WC_Tax::calc_tax($share, $rates, true) as $rateId => $tax) {
                    $taxes[(int) $rateId] = ($taxes[(int) $rateId] ?? 0.0) + (float) $tax;
                }
            }
        }

        return new self(sanitize_title($label), $label, $gross, self::roundTaxes($taxes));
    }

    public function withAdded(self $other): self
    {
        $taxes = $this->taxes;
        foreach ($other->taxes as $rateId => $tax) {
            $taxes[$rateId] = ($taxes[$rateId] ?? 0.0) + $tax;
        }

        return new self(
            $this->feeId,
            $this->label,
            round($this->gross + $other->gross, wc_get_price_decimals()),
            self::roundTaxes($taxes),
        );
    }

    public function net(): float
    {
        return round($this->gross - array_sum($this->taxes), wc_get_price_decimals());
    }

    /**
     * @return array<int, float>
     */
    public function precisionTaxes(): array
    {
        return array_map(static fn (float $tax): float => (float) wc_add_number_precision(-$tax), $this->taxes);
    }

    public function matchesPrecisionTotal(float $precisionTotal): bool
    {
        return round($precisionTotal) === round(wc_add_number_precision(-$this->net()));
    }

    /**
     * @param array<int, float> $taxes
     * @return array<int, float>
     */
    private static function roundTaxes(array $taxes): array
    {
        return array_map(static fn (float $tax): float => (float) wc_round_tax_total($tax), $taxes);
    }
}
