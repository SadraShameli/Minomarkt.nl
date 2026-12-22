<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Emails\Testing;

final readonly class TestMailMessage implements \JsonSerializable
{
    private const string THEME_IMAGE = '/(?<=src=")https?:%s(\/[^"?]+)(?=")/';

    /**
     * @param list<string> $headers
     * @param array<string, string> $images
     */
    private function __construct(
        public string $to,
        public string $subject,
        public string $html,
        public array $headers,
        public string $fromName,
        public array $images = [],
        public string $siteUrl = '',
    ) {
    }

    public static function create(string $to, int $number, CapturedMail $mail): self
    {
        return new self($to, sprintf('[Test %02d] %s', $number, $mail->subject), $mail->html, $mail->headers, $mail->fromName);
    }

    public function withEmbeddedThemeImages(): self
    {
        $images = [];
        $html = (string) preg_replace_callback(
            sprintf(self::THEME_IMAGE, preg_quote((string) preg_replace('/^https?:/', '', get_theme_file_uri()), '/')),
            static function (array $match) use (&$images): string {
                $contents = file_get_contents(get_theme_file_path($match[1]));
                if ($contents === false) {
                    throw new \RuntimeException(sprintf('Theme image %s cannot be read.', $match[1]));
                }
                $name = basename($match[1]);
                $images[$name] = base64_encode($contents);

                return 'cid:' . $name;
            },
            $this->html,
        );

        return new self($this->to, $this->subject, $html, $this->headers, $this->fromName, $images, (string) preg_replace('/^https?:/', '', home_url()));
    }

    public function send(): bool
    {
        $fromName = $this->fromName;
        $useFromName = static fn (string $name): string => $fromName !== '' ? $fromName : $name;

        add_filter('wp_mail_from_name', $useFromName);

        try {
            return wp_mail($this->to, $this->subject, $this->html, ['Content-Type: text/html; charset=UTF-8', ...$this->headers]);
        } finally {
            remove_filter('wp_mail_from_name', $useFromName);
        }
    }

    /**
     * @return array<string, mixed>
     */
    public function jsonSerialize(): array
    {
        return get_object_vars($this);
    }
}
