<?php

declare(strict_types=1);

namespace App\ThirdParty\Woo;

use App\Core\Bootable;
use App\Helpers\CartSummary;

final class CartFragments implements Bootable
{
    public function boot(): void
    {
        add_filter('woocommerce_add_to_cart_fragments', [$this, 'fragments']);
    }

    /**
     * @param array<string, string> $fragments
     * @return array<string, string>
     */
    public function fragments(array $fragments): array
    {
        $summary = CartSummary::current();
        $count = $summary->count;

        $fragments['span.site-header__cart-count'] = sprintf(
            '<span class="site-header__cart-count" data-cart-count="%d" data-mino-change="count"%s>%d</span>',
            $count,
            $count <= 0 ? ' hidden' : '',
            $count,
        );

        $fragments['[data-mino-cart-total]'] = sprintf(
            '<span data-mino-cart-total data-mino-change="total">%s</span>',
            $summary->totalHtml,
        );

        return $fragments;
    }
}
