<?php

declare(strict_types=1);

namespace App\Cli;

use App\Order\OrderMeta;
use App\ThirdParty\Woo\ProductOptions\OptionAllocationStore;
use App\ThirdParty\Woo\ProductOptions\OptionInventory;

final class OptionStockReconcileCommand extends Command
{
    private const int BATCH_SIZE = 50;

    private const string CURSOR_OPTION = 'mino_option_stock_reconcile_cursor';

    protected string $name = 'mino options reconcile';

    protected string $shortDesc = 'Reconcile recorded option inventory. --order=<id> retries one order after its cause has been corrected.';

    public function __construct(private readonly OptionInventory $inventory, private readonly OptionAllocationStore $store = new OptionAllocationStore())
    {
    }

    public function handle(array $args, array $assoc): void
    {
        $orderId = (int) \WP_CLI\Utils\get_flag_value($assoc, 'order', 0);
        if ($orderId > 0) {
            $ids = [$orderId];
        } else {
            $cursor = max(0, (int) get_option(self::CURSOR_OPTION, 0));
            $pending = $this->store->recoveryOrderIds($cursor, self::BATCH_SIZE);
            $next = $pending === [] ? 0 : max($pending);
            if (!update_option(self::CURSOR_OPTION, $next, false) && (int) get_option(self::CURSOR_OPTION, 0) !== $next) {
                \WP_CLI::error('Could not persist the option inventory reconciliation cursor.');

                return;
            }
            $review = wc_get_orders([
                'limit' => self::BATCH_SIZE,
                'return' => 'ids',
                'meta_key' => OrderMeta::OPTION_STOCK_REVIEW->value,
                'meta_value' => '1',
                'orderby' => 'ID',
                'order' => 'ASC',
            ]);
            $ids = array_values(array_unique([...$pending, ...array_map('intval', is_array($review) ? $review : [])]));
        }
        $failed = [];
        foreach ($ids as $id) {
            try {
                if (!$this->inventory->reconcile($id)) {
                    $failed[] = $id;
                    \WP_CLI::warning(sprintf('Order %d has no recorded option movement; inspect it manually.', $id));
                }
            } catch (\Throwable $error) {
                $this->inventory->recordFailure($id, $error);
                $failed[] = $id;
            }
        }
        if ($failed !== []) {
            \WP_CLI::error(sprintf('Option inventory still requires review for orders #%s.', implode(', #', $failed)));

            return;
        }
        \WP_CLI::success(sprintf('Reconciled %d option inventory orders.', count($ids)));
    }
}
