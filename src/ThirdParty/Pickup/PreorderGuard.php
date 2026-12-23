<?php

declare(strict_types=1);

namespace App\ThirdParty\Pickup;

use App\Core\Bootable;
use App\Core\Content\PostType;
use App\Product\Product;
use App\ThirdParty\Checkout\CheckoutRejection;

final class PreorderGuard implements Bootable
{
    private const LOG_FORMAT = '[Mino Preorder] product=%d: pickup date or order deadline cannot be read, ordering is closed';

    /** @var array<int, true> */
    private array $reportedUnreadable = [];

    public function boot(): void
    {
        add_filter('woocommerce_is_purchasable', [$this, 'closeAfterDeadline'], 20, 2);
        add_filter('woocommerce_cart_product_cannot_be_purchased_message', [$this, 'closedMessage'], 10, 2);
        add_filter('woocommerce_cart_item_removed_message', [$this, 'closedMessage'], 10, 2);
        add_action('admin_notices', [$this, 'warnUncappedStock']);
        add_action('woocommerce_check_cart_items', [$this, 'enforceCart']);
    }

    public function closeAfterDeadline(bool $purchasable, \WC_Product $product): bool
    {
        return $purchasable && !$this->isClosed(Product::from($product));
    }

    public function closedMessage(string $message, \WC_Product $product): string
    {
        if (!$this->isClosed(Product::from($product))) {
            return $message;
        }

        return sprintf(__('Voorbestellen van %s is gesloten.', 'minomarkt'), $product->get_name());
    }

    public function warnUncappedStock(): void
    {
        $screen = function_exists('get_current_screen') ? get_current_screen() : null;
        if ($screen === null || $screen->base !== 'post' || $screen->post_type !== PostType::Product->value) {
            return;
        }

        $post = get_post();
        $product = $post instanceof \WP_Post ? Product::find($post->ID) : null;
        if ($product === null || !$product->isPreorder() || self::capsStock($product->wc())) {
            return;
        }

        echo '<div class="notice notice-warning"><p>' . esc_html__(
            'Deze voorbestelling heeft geen vaste capaciteit. Houd de voorraad bij met een vast aantal en sta nabestellingen niet toe: de voorraad bepaalt hoeveel er voor de afhaaldag besteld kan worden.',
            'minomarkt',
        ) . '</p></div>';
    }

    public function enforceCart(): void
    {
        $issue = PreorderCart::current()->issue();
        if ($issue !== null) {
            wc_add_notice($issue->message(), 'error', CheckoutRejection::PreorderCartIssue->noticeData());
        }
    }

    private function isClosed(Product $product): bool
    {
        if (!$product->isPreorder()) {
            return false;
        }

        $preorder = $product->preorder();
        if ($preorder === null) {
            $this->reportUnreadable($product->id());

            return true;
        }

        return !$preorder->isOpenNow();
    }

    private function reportUnreadable(int $productId): void
    {
        if (isset($this->reportedUnreadable[$productId])) {
            return;
        }

        $this->reportedUnreadable[$productId] = true;
        error_log(sprintf(self::LOG_FORMAT, $productId));
    }

    private static function capsStock(\WC_Product $product): bool
    {
        return $product->managing_stock() && $product->get_stock_quantity() !== null && !$product->backorders_allowed();
    }
}
