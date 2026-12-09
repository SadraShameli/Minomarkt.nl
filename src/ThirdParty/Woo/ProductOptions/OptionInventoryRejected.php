<?php

declare(strict_types=1);

namespace App\ThirdParty\Woo\ProductOptions;

final class OptionInventoryRejected extends \RuntimeException
{
    /** @param list<string> $errors */
    public function __construct(array $errors = [], string $productName = '', public readonly bool $requiresReview = false)
    {
        $message = $errors !== [] ? implode(' ', $errors) : __('Een geselecteerde productoptie is niet meer beschikbaar in dit aantal. Controleer je keuzes in het winkelmandje.', 'minomarkt');
        parent::__construct($productName !== '' ? $productName . ': ' . $message : $message);
    }
}
