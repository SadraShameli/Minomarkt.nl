<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Emails;

use Automattic\WooCommerce\Internal\StockNotifications\Notification;

final class StockNotificationProduct
{
    /**
     * @param array<string, mixed> $args
     * @return array<string, string>
     */
    public static function context(array $args): array
    {
        $product = $args['product'] ?? null;
        $notification = $args['notification'] ?? null;
        if (!$product instanceof \WC_Product) {
            throw new \InvalidArgumentException('A stock notification needs a product.');
        }

        $details = $notification instanceof Notification ? (string) $notification->get_product_formatted_variation_list(true) : '';

        return [
            'product_name' => $product->get_name(),
            'product_photo_url' => MailPhoto::forProduct($product),
            'product_details_html' => MailMarkup::inline($details),
            'product_price_html' => MailMarkup::inline($product->get_price_html()),
        ];
    }
}
