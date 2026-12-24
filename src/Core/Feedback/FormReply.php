<?php

declare(strict_types=1);

namespace App\Core\Feedback;

use App\Helpers\Toast;

final readonly class FormReply
{
    private const string JSON = 'application/json';

    /**
     * @param array<string, string> $tokens
     */
    private function __construct(
        private FormReplyStatus $status,
        private string $html = '',
        private string $url = '',
        private ?Toast $toast = null,
        private array $tokens = [],
    ) {
    }

    public static function sent(string $html, string $url = '', ?Toast $toast = null): self
    {
        return new self(FormReplyStatus::Sent, $html, $url, $toast);
    }

    public static function rejected(string $html, ?Toast $toast = null): self
    {
        return new self(FormReplyStatus::Rejected, $html, toast: $toast);
    }

    /**
     * @param array<string, string> $tokens
     */
    public static function expired(array $tokens): self
    {
        return new self(FormReplyStatus::Expired, tokens: $tokens);
    }

    public static function elsewhere(string $url): self
    {
        return new self(FormReplyStatus::Elsewhere, url: $url);
    }

    public static function isAwaited(): bool
    {
        return str_contains((string) ($_SERVER['HTTP_ACCEPT'] ?? ''), self::JSON);
    }

    public static function expiredMessage(): string
    {
        return __('Het formulier was verlopen. Verstuur het opnieuw.', 'minomarkt');
    }

    public function send(): never
    {
        nocache_headers();
        wp_send_json([
            'status' => $this->status->value,
            'html' => $this->html,
            'url' => $this->url,
            'toast' => $this->toast?->toArray(),
            'tokens' => (object) $this->tokens,
        ]);
    }
}
