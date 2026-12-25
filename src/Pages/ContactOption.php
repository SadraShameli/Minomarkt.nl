<?php

declare(strict_types=1);

namespace App\Pages;

use App\Helpers\ContactChannels;
use App\Helpers\ContactDetails;
use App\Shop\ShopFacts;

final readonly class ContactOption
{
    private const string PHONE_SCHEME = 'tel:';

    private const string NEW_TAB = '_blank';

    private function __construct(
        public string $title,
        public string $text,
        public string $url,
        public Drawing $drawing,
        public string $target = '',
    ) {
    }

    /**
     * @param list<PageAction> $actions
     * @return list<self>
     */
    public static function listOf(array $actions): array
    {
        $channels = ContactChannels::current();
        $phone = array_find($actions, self::isPhone(...));
        $email = array_first(ContactDetails::build(showsAddress: false, showsPhone: false));
        $street = ShopFacts::street();

        return array_values(array_filter([
            $channels->phone === '' ? null : new self($phone->link->title ?? __('Bel ons', 'minomarkt'), $channels->phone, $channels->phoneUrl, Drawing::Receiver),
            $channels->whatsappUrl === '' ? null : new self(__('WhatsApp', 'minomarkt'), __('Stuur een appje', 'minomarkt'), $channels->whatsappUrl, Drawing::Chat, self::NEW_TAB),
            $email === null ? null : new self(__('E-mail', 'minomarkt'), $email->lines[0], $email->url, Drawing::Envelope),
            $street === '' ? null : new self(__('Route', 'minomarkt'), $street, ShopFacts::directionsUrl(), Drawing::Route, self::NEW_TAB),
        ]));
    }

    /**
     * @param list<PageAction> $actions
     * @return list<PageAction>
     */
    public static function otherActions(array $actions): array
    {
        return array_values(array_filter($actions, static fn (PageAction $action): bool => !self::isPhone($action)));
    }

    private static function isPhone(PageAction $action): bool
    {
        return str_starts_with($action->link->url, self::PHONE_SCHEME);
    }
}
