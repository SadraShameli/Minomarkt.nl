<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Emails;

use App\ThirdParty\Notifications\Emails\Reading\HtmlMailReader;
use App\ThirdParty\Notifications\Emails\Reading\MailReader;
use App\ThirdParty\Notifications\Emails\Reading\PlainMailReader;

enum MailContentType: string
{
    case Html = 'text/html';
    case Plain = 'text/plain';
    case Multipart = 'multipart';
    case Other = 'other';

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

    public function reader(): ?MailReader
    {
        return match ($this) {
            self::Html => new HtmlMailReader(),
            self::Plain => new PlainMailReader(),
            self::Multipart, self::Other => null,
        };
    }
}
