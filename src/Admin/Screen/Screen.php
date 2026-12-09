<?php

declare(strict_types=1);

namespace App\Admin\Screen;

use App\ThirdParty\Notifications\Chat\ChatTopic;

final readonly class Screen
{
    /**
     * @param list<ScreenSection> $sections
     * @param list<ButtonRow>     $rows
     */
    public function __construct(
        public ScreenRoute $route,
        public string $title,
        public array $sections,
        public array $rows = [],
        public ?ScreenSelect $select = null,
        public Visibility $visibility = Visibility::Public,
        public DeliveryOptions $delivery = new DeliveryOptions(),
        public ?Pagination $pagination = null,
        public ?Icon $icon = null,
        public ?ButtonRow $navigation = null,
    ) {
        $occupied = count($rows) + ($select !== null ? 1 : 0) + ($pagination?->isPaged() === true ? 1 : 0) + ($navigation !== null ? 1 : 0);
        if ($occupied > ScreenEnvelope::MAX_ROWS) {
            throw new \InvalidArgumentException(sprintf('A screen holds at most %d component rows, got %d.', ScreenEnvelope::MAX_ROWS, $occupied));
        }
    }

    public function inTopic(ChatTopic $topic): self
    {
        return new self(
            route: $this->route,
            title: $this->title,
            sections: $this->sections,
            rows: $this->rows,
            select: $this->select,
            visibility: $this->visibility,
            delivery: new DeliveryOptions($this->delivery->notify, $this->delivery->protectContent, $topic),
            pagination: $this->pagination,
            icon: $this->icon,
            navigation: $this->navigation,
        );
    }

    public function withFootnote(string $footnote): self
    {
        return new self(
            route: $this->route,
            title: $this->title,
            sections: [...$this->sections, new ScreenSection(null, [new ScreenLine([TextSpan::italic($footnote)])])],
            rows: $this->rows,
            select: $this->select,
            visibility: $this->visibility,
            delivery: $this->delivery,
            pagination: $this->pagination,
            icon: $this->icon,
            navigation: $this->navigation,
        );
    }

    public function confidential(bool $newMessage = false): self
    {
        return new self(
            route: $this->route,
            title: $this->title,
            sections: $this->sections,
            rows: $this->rows,
            select: $this->select,
            visibility: $newMessage || $this->visibility === Visibility::PrivateMessage ? Visibility::PrivateMessage : Visibility::InvokerOnly,
            delivery: new DeliveryOptions($this->delivery->notify, true, $this->delivery->topic),
            pagination: $this->pagination,
            icon: $this->icon,
            navigation: $this->navigation,
        );
    }
}
