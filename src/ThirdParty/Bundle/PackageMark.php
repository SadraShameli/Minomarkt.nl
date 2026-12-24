<?php

declare(strict_types=1);

namespace App\ThirdParty\Bundle;

use App\Order\OrderMeta;

final readonly class PackageMark
{
    public function __construct(
        public int $bundleId,
        public string $token,
        public string $title,
        public float $savings,
    ) {
    }

    public static function of(\WC_Order_Item_Product $item): ?self
    {
        $stored = json_decode((string) $item->get_meta(OrderMeta::ITEM_PACKAGE->value, true), true);
        $token = is_array($stored) ? (string) ($stored['token'] ?? '') : '';

        return $token === '' ? null : new self(
            (int) ($stored['id'] ?? 0),
            $token,
            (string) ($stored['title'] ?? ''),
            (float) ($stored['savings'] ?? 0.0),
        );
    }

    public function stamp(\WC_Order_Item_Product $item): void
    {
        $item->update_meta_data(OrderMeta::ITEM_PACKAGE->value, (string) wp_json_encode([
            'id' => $this->bundleId,
            'token' => $this->token,
            'title' => $this->title,
            'savings' => $this->savings,
        ], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));
    }
}
