<?php

declare(strict_types=1);

namespace App\ThirdParty\Woo\ProductOptions;

final class CatalogPriceUnavailable extends \RuntimeException
{
    public function __construct(public readonly int $productId, public readonly CatalogPriceIssue $issue)
    {
        parent::__construct(sprintf('Product %d: %s.', $productId, $issue->value));
    }
}
