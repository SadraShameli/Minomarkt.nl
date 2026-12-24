<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Options;

use App\Core\Config\Section\BundleHubOptions;
use App\Core\Content\PostStatus;
use App\Core\Content\PostType;
use App\ThirdParty\ACF\Base\BaseOptions;
use App\ThirdParty\Bundle\BundleHub;

final class OptionsBundleHub extends BaseOptions
{
    public static string $pageTitle = 'Pakkettenpagina';

    public static string $menuTitle = 'Pakkettenpagina';

    public static string $menuSlug = 'bundle-hub';

    protected bool $isMain = false;

    public function __construct()
    {
        parent::__construct();

        if (is_admin()) {
            $this->showUsualText(BundleHubOptions::TITLE, BundleHub::usualTitle(...));
            $this->showUsualText(BundleHubOptions::TEXT, BundleHub::usualIntro(...));
            $this->showUsualText(BundleHubOptions::DESCRIPTION, BundleHub::usualDescription(...));
        }
    }

    protected function getParentSlug(): string
    {
        return 'edit.php?post_type=' . PostType::Bundle->value;
    }

    protected function addFields(): void
    {
        $this->fields
            ->addText(BundleHubOptions::TITLE, [
                'label' => 'Titel',
                'instructions' => 'De grote kop bovenaan de pagina met alle pakketten, en de titel in Google. Leeg: de site gebruikt Pakketten en maaltijddeals.',
            ])
            ->addTextarea(BundleHubOptions::TEXT, [
                'label' => 'Tekst',
                'instructions' => 'Staat onder de titel. Leeg: er staat geen tekst.',
                'rows' => 4,
            ])
            ->addTextarea(BundleHubOptions::DESCRIPTION, [
                'label' => 'Omschrijving voor Google',
                'instructions' => 'Niet zichtbaar op de pagina. Google toont deze tekst onder de titel, houd hem onder de 160 tekens. Leeg: de site maakt zelf een omschrijving.',
                'rows' => 3,
            ])
            ->addPostObject(BundleHubOptions::BUNDLE, [
                'label' => 'Foto van pakket',
                'instructions' => 'De vierkante foto van dit pakket staat bovenaan de pagina, op een computer. Leeg: de foto van het Gezinspakket.',
                'post_type' => [PostType::Bundle->value],
                'post_status' => [PostStatus::Publish->value],
                'return_format' => 'id',
                'allow_null' => 1,
            ])
        ;
    }

    /**
     * @param \Closure(): string $text
     */
    private function showUsualText(string $field, \Closure $text): void
    {
        add_filter('acf/load_field/name=' . $field, static fn (array $loaded): array => [...$loaded, 'default_value' => $text()]);
    }
}
