<?php

declare(strict_types=1);

namespace App\Helpers;

final readonly class Toast implements \JsonSerializable
{
    /**
     * @param list<string> $lines
     * @param list<string> $undoKeys
     */
    public function __construct(
        public ToastType $type,
        public string $message,
        public ?string $link = null,
        public ?string $photo = null,
        public array $lines = [],
        public array $undoKeys = [],
        public bool $stays = false,
        public ToastSource $source = ToastSource::Page,
    ) {
    }

    public static function error(string $message): self
    {
        return new self(ToastType::Error, $message);
    }

    /**
     * @param array<array-key, string> $messages
     */
    public static function errors(array $messages): self
    {
        $unique = array_values(array_unique($messages));

        return new self(ToastType::Error, implode(' ', $unique), lines: array_map(esc_html(...), $unique));
    }

    public static function success(string $message, ?string $link = null, ?string $photo = null): self
    {
        return new self(ToastType::Success, $message, $link, $photo);
    }

    public static function addedToCart(string $name, int $quantity = 1, ?string $photo = null): self
    {
        return self::success(
            sprintf(__('%s toegevoegd aan winkelmandje', 'minomarkt'), $quantity > 1 ? $quantity . '× ' . $name : $name),
            wc_get_cart_url(),
            $photo,
        );
    }

    public static function info(string $message): self
    {
        return new self(ToastType::Info, $message);
    }

    /**
     * @param list<string> $undoKeys
     */
    public static function removed(string $message, array $undoKeys): self
    {
        return new self(ToastType::Success, $message, undoKeys: $undoKeys);
    }

    /**
     * @return array<string, bool|string|list<string>>
     */
    public function jsonSerialize(): array
    {
        return $this->toArray();
    }

    /**
     * @return array{type: string, message: string, link?: string, photo?: string, lines?: list<string>, undoKeys?: list<string>, stays?: true, source?: string}
     */
    public function toArray(): array
    {
        $payload = [
            'type' => $this->type->value,
            'message' => $this->message,
        ];

        if ($this->link !== null) {
            $payload['link'] = $this->link;
        }
        if ($this->photo !== null) {
            $payload['photo'] = $this->photo;
        }
        if ($this->lines !== []) {
            $payload['lines'] = $this->lines;
        }
        if ($this->undoKeys !== []) {
            $payload['undoKeys'] = $this->undoKeys;
        }
        if ($this->stays) {
            $payload['stays'] = true;
        }
        if ($this->source !== ToastSource::Page) {
            $payload['source'] = $this->source->value;
        }

        return $payload;
    }
}
