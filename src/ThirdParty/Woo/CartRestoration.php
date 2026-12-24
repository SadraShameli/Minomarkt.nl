<?php

declare(strict_types=1);

namespace App\ThirdParty\Woo;

use App\Helpers\WcNoticeError;
use App\Helpers\WcNotices;

final readonly class CartRestoration
{
    private const string SESSION_COUPONS = 'mino_removed_row_coupons';

    public function __construct(private \WC_Cart $cart)
    {
    }

    /**
     * @param list<string> $keys
     */
    public function remove(array $keys): bool
    {
        $coupons = $this->cart->get_applied_coupons();
        $isRemoved = $keys !== [] && array_all($keys, $this->cart->remove_cart_item(...));
        WC()->session?->set(self::SESSION_COUPONS, $coupons);

        return $isRemoved;
    }

    /**
     * @param list<string> $keys
     */
    public function restore(array $keys, string $beforeKey): ?string
    {
        $contents = $this->cart->get_cart_contents();
        $removed = $this->cart->get_removed_cart_contents();
        if ($keys === [] || array_diff($keys, array_keys($removed)) !== []) {
            return __('Kan deze regel niet terugzetten.', 'minomarkt');
        }

        $coupons = array_unique([...$this->cart->get_applied_coupons(), ...$this->rememberedCoupons()]);
        $earlier = $this->problems();
        foreach ($keys as $key) {
            $this->cart->restore_cart_item($key);
            $added = (int) ($contents[$key]['quantity'] ?? 0);
            if ($added > 0) {
                $this->cart->set_quantity($key, (int) $removed[$key]['quantity'] + $added, false);
            }
        }

        $problems = array_diff($this->problems(), $earlier);
        if ($problems !== []) {
            $this->takeBack($keys, $contents, $removed);
        } else {
            $this->placeBefore($keys, $beforeKey);
            WC()->session?->set(self::SESSION_COUPONS, null);
        }
        $this->cart->calculate_totals();
        $this->applyAgain($coupons);

        return $problems !== [] ? implode(' ', $problems) : null;
    }

    public static function forgetCoupon(string $code): void
    {
        $remembered = WC()->session?->get(self::SESSION_COUPONS);
        if (is_array($remembered)) {
            WC()->session->set(self::SESSION_COUPONS, array_values(array_diff($remembered, [wc_format_coupon_code($code)])));
        }
    }

    /**
     * @param list<string> $keys
     * @param array<string, array<string, mixed>> $contents
     * @param array<string, array<string, mixed>> $removed
     */
    private function takeBack(array $keys, array $contents, array $removed): void
    {
        foreach ($keys as $key) {
            $quantity = (int) ($contents[$key]['quantity'] ?? 0);
            if ($quantity > 0) {
                $this->cart->set_quantity($key, $quantity, false);
            } else {
                $this->cart->remove_cart_item($key);
            }
        }
        $this->cart->set_removed_cart_contents($removed);
    }

    /**
     * @return list<string>
     */
    private function rememberedCoupons(): array
    {
        $codes = WC()->session?->get(self::SESSION_COUPONS);

        return is_array($codes) ? array_values(array_filter($codes, is_string(...))) : [];
    }

    /**
     * @param array<array-key, string> $codes
     */
    private function applyAgain(array $codes): void
    {
        foreach ($codes as $code) {
            if (!$this->cart->has_discount($code)) {
                $this->cart->apply_coupon($code);
            }
        }
        wc_clear_notices();
    }

    /**
     * @return list<string>
     */
    private function problems(): array
    {
        wc_clear_notices();
        do_action('woocommerce_check_cart_items');
        $messages = array_map(static fn (WcNoticeError $error): string => html_entity_decode($error->message, ENT_QUOTES | ENT_HTML5, 'UTF-8'), WcNotices::errors());
        wc_clear_notices();

        return $messages;
    }

    /**
     * @param list<string> $keys
     */
    private function placeBefore(array $keys, string $beforeKey): void
    {
        $contents = $this->cart->get_cart_contents();
        $restored = array_intersect_key($contents, array_flip($keys));
        $others = array_diff_key($contents, $restored);
        $position = array_search($beforeKey, array_keys($others), true);
        if ($position === false) {
            return;
        }

        $this->cart->set_cart_contents([
            ...array_slice($others, 0, $position, true),
            ...$restored,
            ...array_slice($others, $position, null, true),
        ]);
    }
}
