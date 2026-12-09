<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Emails;

enum MailContentType: string
{
    case Html = 'text/html';
    case Plain = 'text/plain';
    case Multipart = 'multipart';
    case Other = 'other';

    private const string BRACKETED_URL = '/<(https?:\/\/[^\s>]+)>/i';

    private const string DOCUMENT_BODY = '/<body\b[^>]*>(.*)<\/body>/is';

    public static function fromHeaderValue(string $value): self
    {
        $value = strtolower(trim($value));

        return match (true) {
            str_starts_with($value, self::Html->value) => self::Html,
            str_starts_with($value, self::Plain->value) => self::Plain,
            str_starts_with($value, self::Multipart->value . '/') => self::Multipart,
            default => self::Other,
        };
    }

    public function bodyHtml(string $message): ?string
    {
        return match ($this) {
            self::Html => preg_match(self::DOCUMENT_BODY, $message, $matches) === 1 ? $matches[1] : $message,
            self::Plain => wpautop(make_clickable(esc_html((string) preg_replace(self::BRACKETED_URL, '$1', $message)))),
            self::Multipart, self::Other => null,
        };
    }
}
