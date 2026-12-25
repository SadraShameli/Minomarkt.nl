<?php

declare(strict_types=1);

namespace App\Helpers;

use App\Core\Feedback\SessionNotices;
use App\Core\Http\CartAddTiming;
use App\Core\Http\PostRequest;
use App\Core\WooContext;
use App\Pages\CartPageContext;
use App\ThirdParty\Analytics\Ga4Item;
use App\ThirdParty\Woo\CartCount;
use Timber\Timber;

final class CartResponse
{
    private const RESPONSE_FIELD = 'mino_cart_response';
    private const SUMMARY_RESPONSE = 'summary';
    private const PHOTO_SIZE = 'thumbnail';

    public static function send(?Toast $toast = null, int $status = 200, ?string $addedItemKey = null, ?CartAddTiming $timing = null, ?Ga4Item $addedPackage = null, ?string $replacedItemKey = null): never
    {
        $responseStart = $timing !== null ? microtime(true) : 0.0;
        $payload = self::payload($toast, $status, $addedItemKey, $addedPackage, $replacedItemKey);
        CartCount::send();
        $timing?->send($responseStart);
        wp_send_json($payload, $status);
    }

    private static function payload(?Toast $toast, int $status, ?string $addedItemKey, ?Ga4Item $addedPackage, ?string $replacedItemKey): CartPayload
    {
        $cart = WooContext::cart();
        $current = CartSummary::current();
        $summary = PostRequest::text(self::RESPONSE_FIELD) === self::SUMMARY_RESPONSE;

        return new CartPayload(
            ok: $status < 400,
            cartCount: $current->count,
            cartTotalHtml: $current->subtotalHtml,
            items: self::items($cart, $addedItemKey, $summary),
            cartPageHtml: $summary ? '' : self::renderCartPage(),
            addedItemKey: $addedItemKey,
            addedPackage: $addedPackage,
            replacedItemKey: $replacedItemKey,
            toast: $toast,
            messages: SessionNotices::take(),
        );
    }

    /**
     * @return list<CartItemResponse>
     */
    private static function items(?\WC_Cart $cart, ?string $addedItemKey, bool $onlyAdded): array
    {
        $items = [];
        foreach ($cart?->get_cart() ?? [] as $key => $item) {
            if (!$onlyAdded || (string) $key === $addedItemKey) {
                $items[] = CartItemResponse::of(CartItemView::fromCartItem((string) $key, $item, self::PHOTO_SIZE));
            }
        }

        return $items;
    }

    private static function renderCartPage(): string
    {
        return (string) Timber::compile('cart/body.twig', CartPageContext::currentBody());
    }
}
