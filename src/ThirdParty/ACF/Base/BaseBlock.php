<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Base;

use App\Core\Enqueues;
use App\Core\Gutenberg;
use App\Core\Cache\Cache;
use App\Core\Cache\CacheGroup;
use App\Core\ThemeRevision;
use App\Pages\PageBlock;
use App\Pages\PageSection;
use App\ThirdParty\ACF\Reusable\ReusableFields;
use StoutLogic\AcfBuilder\FieldsBuilder;
use Timber\Timber;

abstract class BaseBlock
{
    public static string $blockName;

    public static string $blockTitle;

    public static string $blockIcon = 'block-default';

    public static string $blockMessage = '';

    public static bool $searchIndexable = true;

    public static ?string $heroImageField = null;

    /** @var array<string> */
    public static array $blockKeywords = [];

    protected FieldsBuilder $fields;

    /** @var BaseBlock[] */
    protected static array $instances = [];

    public function __construct()
    {
        static::$instances[] = $this;
    }

    public static function register(): void
    {
        usort(static::$instances, static fn (BaseBlock $a, BaseBlock $b): int => strcmp($a::$blockTitle, $b::$blockTitle));

        $revision = ThemeRevision::current();
        $cache = Cache::for(CacheGroup::BlockFields, DAY_IN_SECONDS, false);
        $key = hash('sha256', (string) $revision . get_locale() . acf_get_setting('version'));
        $groups = $revision !== null ? $cache->get($key) : null;
        $built = [];
        foreach (static::$instances as $instance) {
            $instance->registerBlock();
            $name = $instance::blockTypeName();
            $group = $groups[$name] ?? null;
            if (!is_array($group)) {
                $group = $instance->buildFieldGroup();
                $built[$name] = $group;
            }
            acf_add_local_field_group($group);
        }
        if ($revision !== null && $built !== []) {
            $cache->set($key, $built + (is_array($groups) ? $groups : []));
        }
    }

    public static function blockTypeName(): string
    {
        return 'acf/' . static::blockSlug();
    }

    /**
     * @return list<string>
     */
    public static function unindexedBlockTypeNames(): array
    {
        $unindexed = array_filter(static::$instances, static fn (BaseBlock $instance): bool => !$instance::$searchIndexable);

        return array_values(array_map(static fn (BaseBlock $instance): string => $instance::blockTypeName(), $unindexed));
    }

    /**
     * @return array<string, string>
     */
    public static function heroImageFields(): array
    {
        $fields = [];
        foreach (static::$instances as $instance) {
            if ($instance::$heroImageField !== null) {
                $fields[$instance::blockTypeName()] = $instance::$heroImageField;
            }
        }

        return $fields;
    }

    /**
     * @param array<string, mixed> $block
     * @param string               $content
     * @param bool                 $is_preview
     */
    public function renderCallbackACF(array $block, string $content = '', bool $is_preview = true): void
    {
        $context = Timber::context();
        $fields = get_fields() ?: [];

        $context['fields'] = $fields;
        $context['blockLayout'] = $fields['layout'] ?? null;

        $this->renderCallback($context, $fields, $block, $content, $is_preview);
    }

    abstract protected function addFields(): void;

    abstract protected function addFieldsContent(): void;

    abstract protected function addFieldsSettings(): void;

    /**
     * @param array<string, mixed> $context
     * @param array<string, mixed> $fields
     * @param array<string, mixed> $block
     * @param string               $content
     * @param bool                 $is_preview
     */
    protected function renderCallback(
        array $context,
        array $fields,
        array $block,
        string $content = '',
        bool $is_preview = true,
    ): void {
        $section = PageSection::of(PageBlock::rendered(static::blockTypeName(), (string) ($block['id'] ?? '')));

        if ($section !== null) {
            wp_enqueue_style(Enqueues::SECTION_STYLES);
            Timber::render('blocks/section.twig', ['section' => $section, 'isPreview' => $is_preview]);
        }
    }

    protected static function blockSlug(): string
    {
        return 'block-' . str_replace('_', '-', static::$blockName);
    }

    private function registerBlock(): void
    {
        acf_register_block_type([
            'category' => Gutenberg::$blockCategorySlug,
            'icon' => static::$blockIcon,
            'keywords' => [static::$blockTitle, ...static::$blockKeywords],
            'mode' => 'edit',
            'name' => static::blockSlug(),
            'render_callback' => [&$this, 'renderCallbackACF'],
            'title' => static::$blockTitle,
        ]);
    }

    /** @return array<string, mixed> */
    private function buildFieldGroup(): array
    {
        $this->fields = ReusableFields::setupGroup('Block: ' . static::$blockTitle);

        $this->fields->addAccordion('message', [
            'label' => static::$blockMessage ? static::$blockTitle . ' • ' . static::$blockMessage : static::$blockTitle,
        ]);

        $this->addFieldsContentDefault();
        $this->addFieldsContent();
        $this->addFields();
        $this->addFieldsSettingsDefault();

        $this->fields->setLocation('block', '==', static::blockTypeName());

        return $this->fields->build();
    }

    private function addFieldsContentDefault(): void
    {
        $this->fields
            ->addFields(ReusableFields::tabContent())
        ;
    }

    private function addFieldsSettingsDefault(): void
    {
        $this->fields
            ->addFields(ReusableFields::tabSettings())
        ;

        $this->addFieldsSettings();

        $this->fields
            ->addFields(ReusableFields::tabLayout())
            ->addGroup('layout', [
                'label' => 'Layout',
            ])
            ->addFields(ReusableFields::spacing())
            ->addFields(ReusableFields::width())
            ->addFields(ReusableFields::anchor())
            ->endGroup()
        ;
    }
}
