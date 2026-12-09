<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Blocks;

use App\Helpers\Button;
use App\ServiceArea\ShopFacts;
use App\ThirdParty\ACF\Base\BaseBlock;
use App\ThirdParty\Woo\WelcomeOffer\WelcomeOfferRepository;
use Timber\Timber;

final class BlockWelcomeOffer extends BaseBlock
{
    private const string FIELD_BENEFITS = 'benefits';

    public static string $blockName = 'welcome-offer';

    public static string $blockTitle = 'Welcome Offer';

    public static string $blockIcon = 'tickets-alt';

    public static string $blockMessage = 'Toont de kortingscode uit Instellingen > Welkomstaanbieding; verborgen als de aanbieding uit staat';

    public static array $blockKeywords = ['welkom', 'korting', 'qr', 'eerste bestelling'];

    protected function renderCallback(array $context, array $fields, array $block, string $content = '', bool $is_preview = true): void
    {
        $offer = WelcomeOfferRepository::current();
        if ($offer === null) {
            if ($is_preview) {
                echo '<p>' . esc_html__('De welkomstaanbieding staat uit of de kortingscode bestaat niet. Controleer Instellingen > Welkomstaanbieding.', 'minomarkt') . '</p>';
            }

            return;
        }

        $benefits = [];
        foreach (is_array($fields[self::FIELD_BENEFITS] ?? null) ? $fields[self::FIELD_BENEFITS] : [] as $row) {
            $text = is_array($row) ? trim((string) ($row['text'] ?? '')) : '';
            if ($text !== '') {
                $benefits[] = $text;
            }
        }

        $context['offer'] = [
            'code' => $offer->code,
            'discount' => $offer->discount,
            'conditions' => $offer->conditions(),
            'benefits' => $benefits,
            'button' => (new Button(__('Kies je gerechten', 'minomarkt'), ShopFacts::menuUrl()))->toContext(),
        ];

        Timber::render('blocks/welcome-offer.twig', $context);
    }

    protected function addFieldsContent(): void
    {
        $this->fields
            ->addText('title', ['label' => 'Title', 'default_value' => __('Welkom bij Mino', 'minomarkt')])
            ->addTextarea('description', ['label' => 'Description', 'rows' => 3])
            ->addRepeater(self::FIELD_BENEFITS, [
                'label' => 'Voordelen van direct bestellen',
                'layout' => 'table',
                'button_label' => 'Voordeel toevoegen',
            ])
            ->addText('text', ['label' => 'Voordeel'])
            ->endRepeater()
        ;
    }

    protected function addFields(): void
    {
    }

    protected function addFieldsSettings(): void
    {
    }
}
