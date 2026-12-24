<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Blocks;

use App\ThirdParty\ACF\Base\BaseBlock;

final class BlockWelcomeOffer extends BaseBlock
{
    private const string FIELD_BENEFITS = 'benefits';

    public static string $blockName = 'welcome-offer';

    public static string $blockTitle = 'Welcome Offer';

    public static string $blockIcon = 'tickets-alt';

    public static string $blockMessage = 'Toont de kortingscode uit Instellingen > Welkomstaanbieding; verborgen als de aanbieding uit staat';

    public static array $blockKeywords = ['welkom', 'korting', 'qr', 'eerste bestelling'];

    protected function addFieldsContent(): void
    {
        $this->fields
            ->addText('title', ['label' => 'Titel', 'instructions' => 'De kop boven de voordelen.', 'default_value' => __('Welkom bij Mino', 'minomarkt')])
            ->addTextarea('description', ['label' => 'Tekst', 'instructions' => 'Staat onder de kop. Leeg: er staat geen tekst.', 'rows' => 3])
            ->addRepeater(self::FIELD_BENEFITS, [
                'label' => 'Voordelen van direct bestellen',
                'instructions' => 'De lijst naast de kop, in deze volgorde. Geen voordelen: dit deel blijft weg.',
                'layout' => 'table',
                'button_label' => 'Voordeel toevoegen',
            ])
            ->addText('text', ['label' => 'Voordeel', 'instructions' => 'Eén regel in de lijst.'])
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
