<?php

declare(strict_types=1);

namespace App\ThirdParty\Woo\ProductOptions;

final readonly class ChosenValue
{
    public string $deltaHtml;

    public function __construct(public string $value, float $delta = 0.0)
    {
        $this->deltaHtml = $delta > 0 ? '+' . wc_price($delta) : '';
    }
}
