<?php

declare(strict_types=1);

namespace App\ThirdParty\Woo;

final class CartAdditions
{
    /**
     * @return array<string, int>
     */
    public static function quantities(\WC_Cart $cart): array
    {
        return array_map(static fn (array $item): int => (int) $item['quantity'], $cart->get_cart());
    }

    /**
     * @param array<string, int> $before
     * @return array<string, int>
     */
    public static function since(\WC_Cart $cart, array $before): array
    {
        $added = [];
        foreach (self::quantities($cart) as $key => $quantity) {
            $more = $quantity - ($before[$key] ?? 0);
            if ($more > 0) {
                $added[$key] = $more;
            }
        }

        return $added;
    }
}
