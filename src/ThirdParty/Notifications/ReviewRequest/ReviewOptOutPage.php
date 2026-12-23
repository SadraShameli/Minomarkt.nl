<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\ReviewRequest;

use App\Helpers\HeaderBarContext;
use App\Pages\NoticeFace;
use App\Pages\PageLink;

final readonly class ReviewOptOutPage
{
    /**
     * @param list<PageLink> $trail
     */
    private function __construct(
        public ReviewOptOutState $state,
        public NoticeFace $face,
        public ?NoticeFace $previousFace,
        public string $formAction,
        public string $contactUrl,
        public array $trail,
    ) {
    }

    public static function build(ReviewOptOutState $state, bool $isAnswer, string $formAction): self
    {
        return new self(
            state: $state,
            face: $state->face(),
            previousFace: $isAnswer ? ReviewOptOutState::Confirm->face() : null,
            formAction: $formAction,
            contactUrl: HeaderBarContext::contactUrl(),
            trail: [
                new PageLink(__('Home', 'minomarkt'), home_url('/')),
                new PageLink(__('Afmelden', 'minomarkt'), ''),
            ],
        );
    }
}
