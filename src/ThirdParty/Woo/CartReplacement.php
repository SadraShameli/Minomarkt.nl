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
        $removed = $this->cart->get_removed_cart_contents();
        $coupons = $this->cart->get_applied_coupons();

        try {
            $this->cart->set_cart_contents(array_diff_key($contents, array_flip($keys)));
            $before = CartAdditions::quantities($this->cart);
            $refusal = $addAgain();
            if ($refusal === null) {
                $this->takePlaceOf($keys, array_keys($contents), array_keys(CartAdditions::since($this->cart, $before)));
                $this->cart->calculate_totals();
            }
        } catch (\Throwable $error) {
            $this->putBack($contents, $removed, $coupons);

            throw $error;
        }
        if ($refusal !== null) {
            $this->putBack($contents, $removed, $coupons);
        }

        return $refusal;
    }

    /**
     * @param array<string, array<string, mixed>> $contents
     * @param array<string, array<string, mixed>> $removed
     * @param array<array-key, string> $coupons
     */
    private function putBack(array $contents, array $removed, array $coupons): void
    {
        $this->cart->set_cart_contents($contents);
        $this->cart->set_removed_cart_contents($removed);
        $this->cart->set_applied_coupons($coupons);
        (new \WC_Cart_Session($this->cart))->set_session();
        $this->cart->calculate_totals();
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
