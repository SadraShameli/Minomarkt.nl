<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Emails;

final readonly class OutgoingMail
{
    private const string CONTENT_TYPE_HEADER = '/^\s*content-type\s*:\s*(.*)$/i';

    private const string HEADER_LINE_BREAK = '/\r\n|\r|\n/';

    private const string SUBJECT_SITE_PREFIX = '/^\[[^\]]*\]\s*/';

    private const string HTML_HEADER = 'Content-Type: text/html; charset=UTF-8';

    /**
     * @param list<string> $headers
     * @param array<string, mixed> $args
     */
    private function __construct(
        public string $subject,
        public string $message,
        private array $headers,
        private array $args,
    ) {
    }

    /**
     * @param array<string, mixed> $args
     */
    public static function fromArgs(array $args): self
    {
        $rawHeaders = $args['headers'] ?? [];
        $lines = is_array($rawHeaders)
            ? array_map(static fn (mixed $line): string => is_scalar($line) ? (string) $line : '', $rawHeaders)
            : (preg_split(self::HEADER_LINE_BREAK, is_scalar($rawHeaders) ? (string) $rawHeaders : '') ?: []);

        return new self(
            is_scalar($args['subject'] ?? null) ? (string) $args['subject'] : '',
            is_scalar($args['message'] ?? null) ? (string) $args['message'] : '',
            array_values(array_filter($lines, static fn (string $line): bool => trim($line) !== '')),
            $args,
        );
    }

    public function contentType(): MailContentType
    {
        foreach ($this->headers as $line) {
            if (preg_match(self::CONTENT_TYPE_HEADER, $line, $matches) === 1) {
                return MailContentType::fromHeaderValue($matches[1]);
            }
        }

        $filtered = apply_filters('wp_mail_content_type', MailContentType::Plain->value);

        return MailContentType::fromHeaderValue(is_string($filtered) ? $filtered : MailContentType::Plain->value);
    }

    public function heading(): string
    {
        return ucfirst(trim((string) preg_replace(self::SUBJECT_SITE_PREFIX, '', $this->subject)));
    }

    /**
     * @return array<string, mixed>
     */
    public function withHtmlMessage(string $html): array
    {
        $headers = array_values(array_filter(
            $this->headers,
            static fn (string $line): bool => preg_match(self::CONTENT_TYPE_HEADER, $line) !== 1,
        ));
        $headers[] = self::HTML_HEADER;

        return array_merge($this->args, ['message' => $html, 'headers' => $headers]);
    }
}
