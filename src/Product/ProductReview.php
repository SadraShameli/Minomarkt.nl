<?php

declare(strict_types=1);

namespace App\Product;

final readonly class ProductReview
{
    private const META_RATING = 'rating';
    private const META_VERIFIED = 'verified';
    private const MYSQL_DATE_FORMAT = 'Y-m-d H:i:s';

    public function __construct(
        public int $id,
        public string $author,
        public int $rating,
        public string $body,
        public \DateTimeImmutable $publishedAt,
        public bool $verified,
    ) {
    }

    public static function fromComment(\WP_Comment $comment): self
    {
        $id = (int) $comment->comment_ID;
        $rating = get_comment_meta($id, self::META_RATING, true);

        return new self(
            $id,
            self::plainText(get_comment_author($comment)),
            is_numeric($rating) ? max(0, min(ProductRating::MAX_STARS, (int) $rating)) : 0,
            self::plainText($comment->comment_content),
            self::publishedAt($comment),
            (bool) get_comment_meta($id, self::META_VERIFIED, true),
        );
    }

    /**
     * @return array{id: int, author: string, rating: int, body: string, dateLabel: string, dateIso: string, verified: bool}
     */
    public function toArray(): array
    {
        return [
            'id' => $this->id,
            'author' => $this->author,
            'rating' => $this->rating,
            'body' => $this->body,
            'dateLabel' => (string) wp_date('j F Y', $this->publishedAt->getTimestamp()),
            'dateIso' => $this->publishedAt->format(\DateTimeInterface::ATOM),
            'verified' => $this->verified,
        ];
    }

    private static function plainText(string $value): string
    {
        return trim(html_entity_decode($value, ENT_QUOTES | ENT_HTML5, 'UTF-8'));
    }

    private static function publishedAt(\WP_Comment $comment): \DateTimeImmutable
    {
        $gmt = \DateTimeImmutable::createFromFormat(self::MYSQL_DATE_FORMAT, $comment->comment_date_gmt, new \DateTimeZone('UTC'));
        if ($gmt instanceof \DateTimeImmutable) {
            return $gmt;
        }

        $local = \DateTimeImmutable::createFromFormat(self::MYSQL_DATE_FORMAT, $comment->comment_date, wp_timezone());

        return $local instanceof \DateTimeImmutable ? $local : new \DateTimeImmutable('@0');
    }
}
