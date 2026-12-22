<?php

declare(strict_types=1);

namespace App\Pages;

use App\Helpers\ContactDetail;
use App\Helpers\ContactDetails;
use App\Helpers\OpeningHoursRow;
use App\Helpers\OpeningHoursTable;
use App\Helpers\OpeningService;
use App\Helpers\OpeningStatus;

final readonly class PageVisit
{
    /**
     * @param list<ContactDetail> $details
     * @param list<OpeningHoursRow> $hours
     */
    private function __construct(
        public string $anchor,
        public string $title,
        public string $text,
        public array $details,
        public array $hours,
        public ?OpeningStatus $pickupStatus,
        public ?OpeningStatus $shopStatus,
        public bool $hasMap,
        public bool $requiresConsent,
    ) {
    }

    public static function of(PageBlock $map): self
    {
        $showsContent = $map->isOn('show_content');
        $showsHours = $map->isOn('show_opening_times');

        return new self(
            $map->anchor(),
            $showsContent ? $map->text('title') : '',
            $showsContent ? $map->html('description') : '',
            $map->isOn('show_contact')
                ? ContactDetails::build($map->isOn('show_address'), $map->isOn('show_phone'), $map->isOn('show_email'))
                : [],
            $showsHours ? OpeningHoursTable::build() : [],
            $showsHours ? OpeningStatus::build() : null,
            $showsHours ? OpeningStatus::build(OpeningService::Shop) : null,
            $map->isOn('show_map'),
            $map->isOn('require_cookie_consent'),
        );
    }
}
