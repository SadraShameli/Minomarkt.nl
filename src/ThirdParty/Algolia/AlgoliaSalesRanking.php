<?php

declare(strict_types=1);

namespace App\ThirdParty\Algolia;

use App\Core\Content\PostStatus;
use App\Core\Content\PostType;

final class AlgoliaSalesRanking
{
    private const string RANK_META = '_mino_sales_rank';

    private const int WINDOW_DAYS = 90;

    private const int ORDERS_PER_PAGE = 200;

    public static function rankOf(int $postId): ?int
    {
        $rank = get_post_meta($postId, self::RANK_META, true);

        return is_numeric($rank) && (int) $rank > 0 ? (int) $rank : null;
    }

    /**
     * @return list<int>
     */
    public function recalculate(): array
    {
        $ranks = $this->rank($this->unitsSold());
        $changed = [];

        foreach ($this->rankedProductIds() as $productId) {
            if ($productId > 0 && !isset($ranks[$productId])) {
                delete_post_meta($productId, self::RANK_META);
                $changed[] = $productId;
            }
        }

        foreach ($ranks as $productId => $rank) {
            if (self::rankOf($productId) !== $rank) {
                update_post_meta($productId, self::RANK_META, $rank);
                $changed[] = $productId;
            }
        }

        return $changed;
    }

    /**
     * @return array<int, int>
     */
    private function unitsSold(): array
    {
        $since = (new \DateTimeImmutable('now', wp_timezone()))->modify('-' . self::WINDOW_DAYS . ' days');
        $unitsSold = [];
        $page = 1;

        do {
            $orders = wc_get_orders([
                'status' => wc_get_is_paid_statuses(),
                'date_created' => '>' . $since->getTimestamp(),
                'limit' => self::ORDERS_PER_PAGE,
                'page' => $page,
                'type' => PostType::Order->value,
            ]);
            $orders = is_array($orders) ? $orders : [];

            foreach ($orders as $order) {
                if (!$order instanceof \WC_Order) {
                    continue;
                }

                foreach ($order->get_items() as $item) {
                    if ($item instanceof \WC_Order_Item_Product && $item->get_product_id() > 0) {
                        $unitsSold[$item->get_product_id()] = ($unitsSold[$item->get_product_id()] ?? 0) + max(0, $item->get_quantity());
                    }
                }
            }

            $page++;
        } while (count($orders) === self::ORDERS_PER_PAGE);

        return array_filter($unitsSold, static fn (int $units): bool => $units > 0);
    }

    /**
     * @param array<int, int> $unitsSold
     * @return array<int, int>
     */
    private function rank(array $unitsSold): array
    {
        $ranks = [];
        foreach ($unitsSold as $productId => $units) {
            $ranks[$productId] = 1 + count(array_filter($unitsSold, static fn (int $other): bool => $other > $units));
        }

        return $ranks;
    }

    /**
     * @return list<int>
     */
    private function rankedProductIds(): array
    {
        return array_values(array_map('intval', get_posts([
            'post_type' => PostType::Product->value,
            'post_status' => PostStatus::Any->value,
            'meta_key' => self::RANK_META,
            'fields' => 'ids',
            'posts_per_page' => -1,
            'no_found_rows' => true,
        ])));
    }
}
