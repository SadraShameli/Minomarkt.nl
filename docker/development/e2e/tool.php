<?php

declare(strict_types=1);

namespace Minomarkt\E2e;

use App\Consent\ConsentChoice;
use App\Product\Product;
use App\ThirdParty\Analytics\AnalyticsOrderMeta;
use App\ThirdParty\Analytics\Ga4Event;
use App\ThirdParty\Bundle\Bundle;
use App\ThirdParty\Bundle\BundleItem;
use App\ThirdParty\Woo\ProductOptions\ProductOptions;
use App\ThirdParty\Woo\ProductOptions\ResolvedOption;
use App\ThirdParty\Woo\ProductOptions\ResolvedOptionGroup;

enum Task: string
{
    case Cart = 'cart';
    case Catalogue = 'catalogue';
    case Clean = 'clean';
    case Coupon = 'coupon';
    case HandOver = 'hand-over';
    case Order = 'order';
    case Payments = 'payments';
}

final class NotATestOrder extends \RuntimeException
{
}

final readonly class Cents
{
    public static function of(mixed $amount): int
    {
        return (int) round((float) $amount * 100);
    }
}

final readonly class Catalogue
{
    /** @return array<string, mixed> */
    public static function read(): array
    {
        $products = wc_get_products(['limit' => -1, 'status' => 'publish', 'type' => 'simple']);
        $dishes = array_filter(is_array($products) ? $products : [], static fn (mixed $product): bool => $product instanceof \WC_Product
            && $product->is_visible() && $product->is_purchasable() && $product->is_in_stock() && !Product::from($product)->isPreorder());

        return [
            'dishes' => array_values(array_map(self::dish(...), $dishes)),
            'packages' => array_values(array_map(self::package(...), array_filter(Bundle::published(), static fn (Bundle $bundle): bool => $bundle->isAvailable()))),
            'pages' => [
                'cart' => wc_get_cart_url(),
                'checkout' => wc_get_checkout_url(),
                'home' => home_url('/'),
                'shop' => wc_get_page_permalink('shop'),
            ],
            'consent' => [
                'cookie' => ConsentChoice::COOKIE,
                'refused' => (string) ConsentChoice::VERSION,
            ],
        ];
    }

    /** @return array<string, mixed> */
    private static function dish(\WC_Product $product): array
    {
        $terms = get_the_terms($product->get_id(), 'product_cat');
        $category = is_array($terms) ? get_term_link($terms[0]) : '';

        return [
            'id' => $product->get_id(),
            'name' => $product->get_name(),
            'url' => $product->get_permalink(),
            'categoryUrl' => is_string($category) ? $category : '',
            'price' => Cents::of(wc_get_price_to_display($product)),
            'isLimited' => $product->managing_stock(),
            'groups' => array_values(array_map(self::group(...), ProductOptions::registry()->getForProduct($product->get_id()))),
        ];
    }

    /** @return array<string, mixed> */
    private static function group(ResolvedOptionGroup $group): array
    {
        return [
            'key' => $group->key,
            'label' => $group->label,
            'type' => $group->selectionType->value,
            'isRequired' => $group->isRequired,
            'most' => $group->maxSelections,
            'isConditional' => $group->condition !== null,
            'options' => array_values(array_map(static fn (ResolvedOption $option): array => [
                'slug' => $option->slug,
                'label' => $option->label,
                'cost' => Cents::of($option->priceDelta),
                'isDefault' => $option->isDefault,
                'isLimited' => $option->stockQuantity !== null,
            ], array_filter($group->options, static fn (ResolvedOption $option): bool => $option->available))),
        ];
    }

    /** @return array<string, mixed> */
    private static function package(Bundle $bundle): array
    {
        return [
            'id' => $bundle->id,
            'title' => $bundle->title,
            'url' => (string) get_permalink($bundle->id),
            'price' => Cents::of($bundle->bundlePrice()),
            'savings' => Cents::of($bundle->savings()),
            'needsChoices' => $bundle->requiresConfiguration(),
            'steps' => array_keys($bundle->itemsNeedingOptions()),
            'items' => array_values(array_map(static fn (BundleItem $item): array => [
                'dishId' => $item->productId,
                'quantity' => $item->quantity,
            ], $bundle->items)),
        ];
    }
}

final readonly class Orders
{
    /** @return array<string, mixed> */
    public static function read(int $id): array
    {
        $order = self::marked($id);

        return [
            'id' => $order->get_id(),
            'number' => $order->get_order_number(),
            'status' => $order->get_status(),
            'payment' => $order->get_payment_method(),
            'isPaid' => $order->get_date_paid() !== null,
            'total' => Cents::of($order->get_total()),
            'lines' => array_values(array_map(static fn (\WC_Order_Item $item): array => [
                'name' => $item->get_name(),
                'quantity' => $item->get_quantity(),
                'total' => $item instanceof \WC_Order_Item_Product ? Cents::of((float) $item->get_total() + (float) $item->get_total_tax()) : 0,
            ], $order->get_items())),
            'discount' => array_sum(array_map(static fn (\WC_Order_Item $fee): int => $fee instanceof \WC_Order_Item_Fee
                ? Cents::of((float) $fee->get_total() + (float) $fee->get_total_tax()) : 0, $order->get_items('fee'))),
        ];
    }

    /** @return array<string, mixed> */
    public static function handOver(int $id, string $status, bool $forgetsSent): array
    {
        $order = self::marked($id);
        if ($forgetsSent) {
            $order->delete_meta_data(AnalyticsOrderMeta::sentFlag(Ga4Event::Purchase)->value);
            $order->save();
        }
        $order->update_status($status);

        return self::read($id);
    }

    /** @return array<string, int> */
    public static function clean(): array
    {
        global $wpdb;

        $ids = array_map(intval(...), $wpdb->get_col($wpdb->prepare("SELECT DISTINCT order_id FROM {$wpdb->prefix}wc_orders_meta WHERE meta_key = %s", TestRun::MARK)));
        foreach ($ids as $id) {
            $order = wc_get_order($id);
            if ($order instanceof \WC_Order) {
                wc_increase_stock_levels($order);
                $order->delete(true);
            }
            $wpdb->delete($wpdb->prefix . 'mino_option_allocations', ['order_id' => $id], ['%d']);
        }
        Coupons::clean();
        $addresses = array_map(static fn (int $number): string => md5(Visitor::address($number)), range(0, Visitor::MOST - 1));
        $counters = 0;
        foreach (array_chunk($addresses, 512) as $chunk) {
            $counters += (int) $wpdb->query($wpdb->prepare(
                "DELETE FROM {$wpdb->prefix}wc_rate_limits WHERE RIGHT(rate_limit_key, 32) IN (" . implode(',', array_fill(0, count($chunk), '%s')) . ')',
                $chunk,
            ));
        }

        return [
            'orders' => count($ids),
            'sessions' => (int) $wpdb->query($wpdb->prepare("DELETE FROM {$wpdb->prefix}woocommerce_sessions WHERE session_value LIKE %s", '%' . $wpdb->esc_like(Marks::sessionPattern()) . '%')),
            'counters' => $counters,
            'left' => (int) $wpdb->get_var($wpdb->prepare("SELECT COUNT(DISTINCT order_id) FROM {$wpdb->prefix}wc_orders_meta WHERE meta_key = %s", TestRun::MARK)),
        ];
    }

    private static function marked(int $id): \WC_Order
    {
        $order = wc_get_order($id);
        if (!$order instanceof \WC_Order || $order->get_meta(TestRun::MARK) !== TestRun::current()->id) {
            throw new NotATestOrder(sprintf('Order %d does not belong to this test run.', $id));
        }

        return $order;
    }
}

final readonly class Carts
{
    /** @return array<string, int> */
    public static function read(string $visitor): array
    {
        $session = (new \WC_Session_Handler())->get_session($visitor);
        $totals = is_array($session) ? maybe_unserialize($session['cart_totals'] ?? '') : null;
        $items = is_array($session) ? maybe_unserialize($session['cart'] ?? '') : null;

        return [
            'total' => Cents::of(is_array($totals) ? $totals['total'] ?? 0 : 0),
            'count' => is_array($items) ? (int) array_sum(array_column($items, 'quantity')) : 0,
        ];
    }
}

final readonly class Coupons
{
    /** @return array{code: string, amount: int} */
    public static function create(int $cents): array
    {
        $coupon = new \WC_Coupon();
        $coupon->set_code('e2e-' . wp_generate_password(8, false));
        $coupon->set_discount_type('fixed_cart');
        $coupon->set_amount((string) ($cents / 100));
        $coupon->update_meta_data(TestRun::MARK, TestRun::current()->id);
        $coupon->save();

        return ['code' => $coupon->get_code(), 'amount' => $cents];
    }

    public static function clean(): void
    {
        foreach (get_posts(['post_type' => 'shop_coupon', 'post_status' => 'any', 'numberposts' => -1, 'fields' => 'ids', 'meta_key' => TestRun::MARK]) as $id) {
            wp_delete_post((int) $id, true);
        }
    }
}

final readonly class Payments
{
    /** @return array<string, bool|string> */
    public static function read(): array
    {
        $key = get_option('mollie-payments-for-woocommerce_test_api_key');

        return [
            'isTestMode' => get_option('mollie-payments-for-woocommerce_test_mode_enabled') === 'yes',
            'hasTestKey' => is_string($key) && str_starts_with($key, 'test_'),
            'hasLiveKey' => (string) get_option('mollie-payments-for-woocommerce_live_api_key') !== '',
            'host' => (string) parse_url(home_url(), PHP_URL_HOST),
        ];
    }
}

/** @var list<string> $args */
$answer = match (Task::from($args[0] ?? '')) {
    Task::Cart => Carts::read($args[1] ?? ''),
    Task::Catalogue => Catalogue::read(),
    Task::Clean => Orders::clean(),
    Task::Coupon => Coupons::create((int) ($args[1] ?? 0)),
    Task::HandOver => Orders::handOver((int) ($args[1] ?? 0), $args[2] ?? '', ($args[3] ?? '') === 'forget'),
    Task::Order => Orders::read((int) ($args[1] ?? 0)),
    Task::Payments => Payments::read(),
};

echo "\n", json_encode($answer, JSON_THROW_ON_ERROR | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE), "\n";
