<?php

declare(strict_types=1);

namespace App\Helpers;

use App\Core\Feedback\SessionNotices;
use App\Core\Http\CartAddTiming;
use App\Core\Http\PostRequest;
use App\Core\WooContext;
use App\Pages\CartPageContext;
use Timber\Timber;

final class CartResponse
{
    private const RESPONSE_FIELD = 'mino_cart_response';
    private const SUMMARY_RESPONSE = 'summary';

    public static function send(?Toast $toast = null, int $status = 200, ?string $addedItemKey = null, ?CartAddTiming $timing = null): never
    {
        $responseStart = $timing !== null ? microtime(true) : 0.0;
        $payload = self::payload($toast, $status, $addedItemKey);
        $timing?->send($responseStart);
        wp_send_json($payload, $status);
    }

    /**
     * @return array{
     *     ok: bool,
     *     cartCount: int,
     *     cartTotalHtml: string,
     *     items: array<int, array<string, mixed>>,
     *     cartPageHtml: string,
     *     addedItemKey: string|null,
     *     toast: array<string, mixed>|null,
     *     messages: list<array<string, mixed>>
     * }
     */
    public static function payload(?Toast $toast = null, int $status = 200, ?string $addedItemKey = null): array
    {
        $cart = WooContext::cart();
        $summary = PostRequest::text(self::RESPONSE_FIELD) === self::SUMMARY_RESPONSE;

        return [
            'ok' => $status < 400,
            'cartCount' => $cart?->get_cart_contents_count() ?? 0,
            'cartTotalHtml' => $cart?->get_cart_subtotal() ?? '',
            'items' => $summary ? self::serializeAddedItem($cart, $addedItemKey) : self::serializeItems(),
            'cartPageHtml' => $summary ? '' : self::renderCartPage(),
            'addedItemKey' => $addedItemKey,
            'toast' => $toast?->toArray(),
            'messages' => array_map(static fn (Toast $message): array => $message->toArray(), SessionNotices::take()),
        ];
    }

    /** @return list<array<string, mixed>> */
    private static function serializeAddedItem(?\WC_Cart $cart, ?string $key): array
    {
        if ($cart === null || $key === null) {
            return [];
        }

        $item = $cart->get_cart_item($key);

        return $item === [] ? [] : [CartItemView::fromCartItem($key, $item, 'thumbnail')->toResponseArray()];
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    public static function serializeItems(): array
    {
        $cart = WooContext::cart();
        if ($cart === null) {
            return [];
        }

        $items = [];

        foreach ($cart->get_cart() as $key => $item) {
            $items[] = CartItemView::fromCartItem((string) $key, $item, 'thumbnail')->toResponseArray();
        }

        return $items;
    }

    /**
     * @param array<string, mixed> $item
     * @return array{id: int, token: string, title: string}|null
     */
    public static function bundleData(array $item): ?array
    {
        $raw = $item['mino_bundle'] ?? null;
        if (!is_array($raw)) {
            return null;
        }

        return [
            'id' => (int) ($raw['id'] ?? 0),
            'token' => (string) ($raw['token'] ?? ''),
            'title' => (string) ($raw['title'] ?? ''),
        ];
    }

    private static function renderCartPage(): string
    {
        return (string) Timber::compile('cart/body.twig', CartPageContext::currentBody());
    }
}
