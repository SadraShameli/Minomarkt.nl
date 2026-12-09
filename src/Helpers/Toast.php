<?php

declare(strict_types=1);

namespace App\Helpers;

final readonly class Toast
{
    public function __construct(
        public ToastType $type,
        public string $message,
        public ?string $link = null,
    ) {
    }

    public static function error(string $message): self
    {
        return new self(ToastType::Error, $message);
    }

    public static function success(string $message, ?string $link = null): self
    {
        return new self(ToastType::Success, $message, $link);
    }

    public static function info(string $message): self
    {
        return new self(ToastType::Info, $message);
    }

    /**
     * @return array{type: string, message: string, link?: string}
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

        return $payload;
    }
}
