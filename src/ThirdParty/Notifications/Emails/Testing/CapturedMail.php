<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Emails\Testing;

use App\ThirdParty\Notifications\Emails\MailContentType;
use App\ThirdParty\Notifications\Emails\OutgoingMail;

final readonly class CapturedMail
{
    private const string REPLACED_HEADERS = '/^\s*(to|cc|bcc|from|content-type)\s*:/i';

    private const string HEADER_LINE_BREAK = '/\r\n|\r|\n/';

    /**
     * @param list<string> $headers
     */
    private function __construct(
        public string $subject,
        public string $html,
        public array $headers,
        public string $fromName,
    ) {
    }

    /**
     * @param array<string, mixed> $args
     */
    public static function fromArgs(array $args): self
    {
        $mail = OutgoingMail::fromArgs($args);
        if ($mail->contentType() !== MailContentType::Html) {
            throw new \UnexpectedValueException(sprintf('"%s" is not an HTML mail.', $mail->subject));
        }
        if (array_filter((array) ($args['attachments'] ?? [])) !== []) {
            throw new \UnexpectedValueException(sprintf('"%s" has attachments, which a test mail cannot carry.', $mail->subject));
        }

        $fromName = apply_filters('wp_mail_from_name', '');

        return new self($mail->subject, $mail->message, self::keptHeaders($args['headers'] ?? []), is_string($fromName) ? $fromName : '');
    }

    /**
     * @return list<string>
     */
    private static function keptHeaders(mixed $headers): array
    {
        $lines = is_array($headers) ? $headers : (preg_split(self::HEADER_LINE_BREAK, is_scalar($headers) ? (string) $headers : '') ?: []);

        return array_values(array_filter(
            array_map(static fn (mixed $line): string => is_scalar($line) ? trim((string) $line) : '', $lines),
            static fn (string $line): bool => $line !== '' && preg_match(self::REPLACED_HEADERS, $line) !== 1,
        ));
    }
}
