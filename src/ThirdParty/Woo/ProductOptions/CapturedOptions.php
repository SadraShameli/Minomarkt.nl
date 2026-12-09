<?php

declare(strict_types=1);

namespace App\ThirdParty\Woo\ProductOptions;

final readonly class CapturedOptions
{
    public const string CART_DATA_KEY = '_mino_captured_options';

    public function __construct(public int $productId, public OptionChoices $choices)
    {
    }
}
