<?php

declare(strict_types=1);

namespace App\ThirdParty\Woo;

final readonly class CartReplacement
{
    public function __construct(private \WC_Cart $cart)
    {
    }

    /**
     * @param list<string> $keys
     * @param \Closure(): ?string $addAgain
     */
    public function replace(array $keys, \Closure $addAgain): ?string
    {
        $contents = $this->cart->get_cart_contents();
        $coupons = $this->cart->get_applied_coupons();
        $this->cart->set_cart_contents(array_diff_key($contents, array_flip($keys)));
        $before = CartAdditions::quantities($this->cart);

        $refusal = $addAgain();
        if ($refusal !== null) {
            $this->cart->set_cart_contents($contents);
            $this->cart->set_applied_coupons($coupons);
        } else {
            $this->takePlaceOf($keys, array_keys($contents), array_keys(CartAdditions::since($this->cart, $before)));
        }
        $this->cart->calculate_totals();

        return $refusal;
    }

    /**
     * @param list<string> $keys
     * @param list<string> $order
     * @param list<string> $added
     */
    private function takePlaceOf(array $keys, array $order, array $added): void
    {
        $contents = $this->cart->get_cart_contents();
        $place = (int) array_search($keys[0] ?? '', $order, true);
        $earlier = array_diff(array_slice($order, 0, $place), $keys, $added);

        $this->cart->set_cart_contents([
            ...array_intersect_key($contents, array_flip($earlier)),
            ...array_intersect_key($contents, array_flip($added)),
            ...array_diff_key($contents, array_flip([...$earlier, ...$added])),
        ]);
    }
}
