<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications;

use App\Admin\Interaction\SystemScreens;
use App\Core\Bootable;
use App\ThirdParty\Notifications\Chat\ChatTopic;
use App\ThirdParty\Notifications\Chat\StaffAlerts;

final class StockAlertNotifier implements Bootable
{
    /**
     * @var array<int, true>
     */
    private array $alerted = [];

    public function boot(): void
    {
        add_action('woocommerce_no_stock', [$this, 'onNoStock']);
    }

    /**
     * @param \WC_Product|false|null $product
     */
    public function onNoStock(mixed $product): void
    {
        if (!$product instanceof \WC_Product || !$product->managing_stock() || $product->is_in_stock()) {
            return;
        }

        $productId = $product->get_id();
        if (isset($this->alerted[$productId])) {
            return;
        }
        $this->alerted[$productId] = true;

        try {
            StaffAlerts::broadcast(
                SystemScreens::stockOut($product->get_name(), (int) $product->get_stock_quantity(), admin_url(sprintf('post.php?post=%d&action=edit', $productId))),
                ChatTopic::Alerts,
            );
        } catch (\Throwable $e) {
            error_log(sprintf('[Mino stock alert] product=%d: %s', $productId, $e->getMessage()));
        }
    }
}
