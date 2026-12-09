<?php

declare(strict_types=1);

namespace App\Admin\Audit;

use App\ThirdParty\ACF\PostTypes\PostTypeAdminAction;

final readonly class AuditLogQuery
{
    public const MAX_PER_PAGE = 200;

    public function page(int $page, int $perPage, ?AuditOutcome $outcome = null, ?int $orderId = null, string $actor = ''): AuditLogPage
    {
        $perPage = max(1, min($perPage, self::MAX_PER_PAGE));
        $page = max(0, $page);
        $query = $this->query($page, $perPage, $outcome, $orderId, $actor);
        $total = (int) $query->found_posts;
        $totalPages = max(1, (int) ceil($total / $perPage));

        if ($page >= $totalPages && $total > 0) {
            $page = $totalPages - 1;
            $query = $this->query($page, $perPage, $outcome, $orderId, $actor);
        }

        $records = [];
        foreach ($query->posts ?? [] as $post) {
            if ($post instanceof \WP_Post) {
                $records[] = AuditLogRecord::fromPost($post);
            }
        }

        return new AuditLogPage($records, $total, min($page, $totalPages - 1), $totalPages);
    }

    private function query(int $page, int $perPage, ?AuditOutcome $outcome, ?int $orderId, string $actor): \WP_Query
    {
        $args = [
            'post_type' => PostTypeAdminAction::$postTypeName,
            'post_status' => PostTypeAdminAction::POST_STATUS,
            'posts_per_page' => $perPage,
            'offset' => $page * $perPage,
            'orderby' => 'ID',
            'order' => 'DESC',
            'ignore_sticky_posts' => true,
            'update_post_term_cache' => false,
        ];

        $meta = [];
        if ($outcome !== null) {
            $meta[] = [
                'key' => PostTypeAdminAction::OUTCOME_META,
                'value' => $outcome->value,
            ];
        }
        if ($orderId !== null) {
            $meta[] = [
                'relation' => 'OR',
                ['key' => 'payload', 'value' => sprintf('"order_id":"%d"', $orderId), 'compare' => 'LIKE'],
                ['key' => 'payload', 'value' => sprintf('"order_ids":"([0-9]+,)*%d(,|")', $orderId), 'compare' => 'REGEXP'],
                ['key' => 'summary', 'value' => sprintf('#%d([^0-9]|$)', $orderId), 'compare' => 'REGEXP'],
            ];
        }
        if ($actor !== '') {
            $meta[] = ['key' => 'actor_display_name', 'value' => $actor, 'compare' => 'LIKE'];
        }
        if ($meta !== []) {
            $args['meta_query'] = $meta;
        }

        return new \WP_Query($args);
    }
}
