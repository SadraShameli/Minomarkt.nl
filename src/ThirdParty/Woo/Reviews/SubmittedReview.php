<?php

declare(strict_types=1);

namespace App\ThirdParty\Woo\Reviews;

use App\Customer\EmailAddress;

final class SubmittedReview
{
    private const int FEWEST_STARS = 1;

    private const int MOST_STARS = 5;

    private const int LONGEST_COMMENT = 2000;

    private static ?self $refused = null;

    private function __construct(
        public readonly int $rating,
        public readonly string $comment,
        public readonly string $author,
        public readonly string $email,
    ) {
    }

    public static function fromPost(): self
    {
        $text = static fn (string $name): string => is_string($_POST[$name] ?? null) ? trim(wp_unslash($_POST[$name])) : '';

        return new self((int) $text('rating'), sanitize_textarea_field($text('comment')), sanitize_text_field($text('author')), sanitize_text_field($text('email')));
    }

    public static function refused(): ?self
    {
        return self::$refused;
    }

    public function refuse(): void
    {
        self::$refused = $this;
    }

    /**
     * @return array<string, string>
     */
    public function errors(): array
    {
        $isGuest = !is_user_logged_in();

        return array_filter([
            'rating' => $this->rating < self::FEWEST_STARS || $this->rating > self::MOST_STARS ? __('Kies een aantal sterren.', 'minomarkt') : '',
            'comment' => match (true) {
                $this->comment === '' => __('Vul je beoordeling in.', 'minomarkt'),
                mb_strlen($this->comment) > self::LONGEST_COMMENT => sprintf(__('Gebruik maximaal %d tekens.', 'minomarkt'), self::LONGEST_COMMENT),
                default => '',
            },
            'author' => $isGuest && $this->author === '' ? __('Vul je naam in.', 'minomarkt') : '',
            'email' => match (true) {
                !$isGuest => '',
                $this->email === '' => __('Vul je e-mailadres in.', 'minomarkt'),
                is_email($this->email) === false => __('Vul een geldig e-mailadres in.', 'minomarkt'),
                EmailAddress::isTooLong($this->email) => EmailAddress::tooLongMessage(),
                default => '',
            },
        ]);
    }

    /**
     * @return array{rating: int, comment: string, author: string, email: string}
     */
    public function entered(): array
    {
        return ['rating' => $this->rating, 'comment' => $this->comment, 'author' => $this->author, 'email' => $this->email];
    }
}
