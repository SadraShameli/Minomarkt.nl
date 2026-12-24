<?php

declare(strict_types=1);

namespace App\ThirdParty\Woo\ProductOptions;

final readonly class ChosenValue
{
    public string $value;

    public string $deltaHtml;

    public bool $isPlain;

    public function __construct(string $value, float $delta = 0.0)
    {
        $plain = PlainAnswer::in($value);
        $this->value = $plain->value ?? $value;
        $this->isPlain = $plain !== null;
        $this->deltaHtml = $delta > 0 ? '+' . wc_price($delta) : '';
    }
}
