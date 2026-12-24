<?php

declare(strict_types=1);

namespace App\Deployment\ContentUpgrade;

use App\Homepage\HomeContext;
use App\Homepage\HomeFact;
use App\Pages\Drawing;
use App\Pages\PageBlock;
use App\ThirdParty\ACF\Blocks\BlockGoogleMap;
use App\ThirdParty\ACF\Blocks\BlockSplitContent;

final readonly class HomepageStep implements ContentUpgradeStep
{
    public function name(): string
    {
        return 'homepage';
    }

    public function pending(): array
    {
        $page = self::page();

        return array_values(array_filter([
            self::shop($page)->knows(HomeFact::FIELD) ? '' : __('Home, deel "Onze winkel": de zichtbare tekst en weetjes in het blok zetten, de foto die niet te zien was leegmaken.', 'minomarkt'),
            self::catering($page)->knows(HomeFact::FIELD) ? '' : __('Home, deel "Catering": de zichtbare tekst en weetjes in het blok zetten, de foto die niet te zien was leegmaken.', 'minomarkt'),
            $page->has(BlockGoogleMap::class) ? __('Home: het blok "Google Map" weghalen, want de homepage toont het niet.', 'minomarkt') : '',
        ]));
    }

    public function run(): void
    {
        $page = self::page();
        $shop = self::shop($page);
        if (!$shop->knows(HomeFact::FIELD)) {
            $page->replace(self::filled($shop, __('Parkeren is gratis.', 'minomarkt'), [
                self::fact(__('Grill', 'minomarkt'), Drawing::Grill),
                self::fact(__('Halal slager', 'minomarkt'), Drawing::Butcher),
                self::fact(__('Supermarkt', 'minomarkt'), Drawing::Groceries, __('Turkse en Perzische supermarkt', 'minomarkt')),
                self::fact(__('Pakketpunt', 'minomarkt'), Drawing::Parcel),
            ]));
        }

        $catering = self::catering($page);
        if (!$catering->knows(HomeFact::FIELD)) {
            $page->replace(self::filled($catering, __('Huisgemaakte pizza\'s, schotels en salades voor een verjaardag, bijeenkomst of etentje.', 'minomarkt'), [
                self::fact(__('Verjaardag', 'minomarkt'), Drawing::Birthday),
                self::fact(__('Bijeenkomst', 'minomarkt'), Drawing::Gathering),
                self::fact(__('Etentje', 'minomarkt'), Drawing::Dinner),
            ]));
        }

        $page->remove(BlockGoogleMap::class);
        $page->save();
    }

    private static function page(): PageDraft
    {
        return PageDraft::open((int) get_option('page_on_front'), 'Home');
    }

    private static function shop(PageDraft $page): BlockDraft
    {
        return $page->block(BlockSplitContent::class, static fn (PageBlock $block): bool => !HomeContext::isCatering($block));
    }

    private static function catering(PageDraft $page): BlockDraft
    {
        return $page->block(BlockSplitContent::class, HomeContext::isCatering(...));
    }

    /**
     * @param list<array<string, string>> $facts
     */
    private static function filled(BlockDraft $block, string $text, array $facts): BlockDraft
    {
        return $block->set('description', '<p>' . $text . '</p>')->set('image', '')->setRows(HomeFact::FIELD, $facts);
    }

    /**
     * @return array<string, string>
     */
    private static function fact(string $label, Drawing $drawing, string $description = ''): array
    {
        return [HomeFact::LABEL => $label, HomeFact::DRAWING => $drawing->value, HomeFact::DESCRIPTION => $description];
    }
}
