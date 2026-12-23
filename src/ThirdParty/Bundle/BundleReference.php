<?php

declare(strict_types=1);

namespace App\ThirdParty\Bundle;

final readonly class BundleReference
{
    public const string CART_KEY = 'mino_bundle';

    public function __construct(
        public int $id,
        public string $token,
        public string $title,
    ) {
    }

    /**
     * @param array<string, mixed> $item
     */
    public static function inItem(array $item): ?self
    {
        $raw = $item[self::CART_KEY] ?? null;

        return is_array($raw)
            ? new self((int) ($raw['id'] ?? 0), (string) ($raw['token'] ?? ''), (string) ($raw['title'] ?? ''))
            : null;
    }

    /**
     * @return array<string, array{id: int, token: string, title: string}>
     */
    public function toCartData(): array
    {
        return [self::CART_KEY => ['id' => $this->id, 'token' => $this->token, 'title' => $this->title]];
    }
}
