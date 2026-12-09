<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Options;

use App\Core\Config\Section\AlgoliaOptions;
use App\ThirdParty\ACF\Base\BaseOptions;
use App\ThirdParty\ACF\Reusable\EncryptedField;

final class OptionsSearch extends BaseOptions
{
    public const string FIELD_ADMIN_API_KEY = 'field_mino_algolia_admin_api_key';

    public static string $pageTitle = 'Zoeken';

    public static string $menuTitle = 'Zoeken';

    public static string $menuSlug = 'zoeken';

    protected bool $isMain = false;

    public function __construct()
    {
        parent::__construct();

        EncryptedField::register(self::FIELD_ADMIN_API_KEY);
    }

    protected function getParentSlug(): string
    {
        return OptionsGeneral::$menuSlug;
    }

    protected function addFields(): void
    {
        $this->fields
            ->addTab('algolia', [
                'label' => 'Algolia',
                'placement' => 'left',
            ])
            ->addMessage('Over Algolia', 'Met Algolia toont de zoekbalk direct resultaten tijdens het typen. Zonder geldige sleutels, of als Algolia niet bereikbaar is, zoekt de site automatisch met Relevanssi. Na het opslaan van nieuwe sleutels wordt de zoekindex direct opnieuw opgebouwd.')
            ->addTrueFalse(AlgoliaOptions::ENABLED, [
                'label' => 'Algolia inschakelen',
                'ui' => 1,
                'default_value' => 1,
            ])
            ->addText(AlgoliaOptions::APP_ID, [
                'label' => 'Application ID',
                'instructions' => 'Te vinden in het Algolia-dashboard onder Settings, API Keys.',
            ])
            ->addText(AlgoliaOptions::SEARCH_API_KEY, [
                'label' => 'Search API Key',
                'instructions' => 'De search-only sleutel. Deze is openbaar en wordt in de browser gebruikt.',
            ])
            ->addPassword(AlgoliaOptions::ADMIN_API_KEY, [
                'label' => 'Write API Key',
                'instructions' => 'Een sleutel met schrijfrechten (addObject, deleteObject, deleteIndex, editSettings). Wordt alleen op de server gebruikt en versleuteld opgeslagen. Laat leeg om de huidige sleutel te behouden.',
            ])
            ->setCustomKey(self::FIELD_ADMIN_API_KEY)
        ;
    }
}
