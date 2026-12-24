<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Emails;

use App\Core\Bootable;

final class StockAlertLink implements Bootable
{
    private const array FILTERS = [
        'woocommerce_email_content_low_stock',
        'woocommerce_email_content_no_stock',
        'woocommerce_email_content_backorder',
    ];

    public function boot(): void
    {
        foreach (self::FILTERS as $filter) {
            add_filter($filter, [$this, 'append'], 10, 2);
        }
    }

    public function append(string $message, mixed $subject): string
    {
        $product = is_array($subject) ? ($subject['product'] ?? null) : $subject;
        if (!$product instanceof \WC_Product) {
            return $message;
        }

        $url = admin_url(sprintf('post.php?post=%d&action=edit', $product->get_parent_id() ?: $product->get_id()));

        return $message . "\n\n" . __('Product bekijken', 'minomarkt') . ': ' . $url;
    }
}
