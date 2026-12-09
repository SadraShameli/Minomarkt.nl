<?php

declare(strict_types=1);

namespace App\ThirdParty\Woo\ProductOptions;

final class OptionPriceCalculator
{
    /**
     * @param array<int, array<string, mixed>> $selections
     */
    public function sumDeltas(array $selections): float
    {
        $sum = 0.0;
        foreach ($selections as $selection) {
            if (isset($selection['priceDelta'])) {
                $sum += (float) $selection['priceDelta'];
            }
        }

        return $sum;
    }
}
