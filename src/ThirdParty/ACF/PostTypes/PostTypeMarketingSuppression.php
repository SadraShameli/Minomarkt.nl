<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\PostTypes;

use App\Core\Content\PostStatus;
use App\Customer\MarketingChannel;
use App\ThirdParty\ACF\Base\BasePostType;

final class PostTypeMarketingSuppression extends BasePostType
{
    public const FIELD_ADDRESS_HASH = 'field_mino_suppression_address_hash';

    public const FIELD_CHANNEL = 'field_mino_suppression_channel';

    public const POST_STATUS = PostStatus::Private->value;

    public static string $postTypeName = 'mino_suppression';

    public static string $pluralName = 'Marketing-afmeldingen';

    public static string $singularName = 'Marketing-afmelding';

    public static string $slug = 'mino-suppression';

    public static string $menuIcon = 'dashicons-dismiss';

    public static bool $showInRest = false;

    public static bool $excludeFromSearch = true;

    public static bool $showInNavMenus = false;

    /** @var array<string, string> */
    public static array $capabilities = [
        'create_posts' => 'do_not_allow',
        'delete_others_posts' => 'manage_options',
        'delete_posts' => 'manage_options',
        'delete_private_posts' => 'manage_options',
        'delete_published_posts' => 'manage_options',
        'edit_others_posts' => 'manage_woocommerce',
        'edit_posts' => 'manage_woocommerce',
        'edit_private_posts' => 'do_not_allow',
        'edit_published_posts' => 'do_not_allow',
        'publish_posts' => 'do_not_allow',
        'read' => 'manage_woocommerce',
        'read_private_posts' => 'manage_woocommerce',
    ];

    public function __construct()
    {
        parent::__construct();

        add_filter('map_meta_cap', self::lockEntry(...), 10, 4);
    }

    protected function addFieldsContent(): void
    {
    }

    protected function addFields(): void
    {
        $choices = [];
        foreach (MarketingChannel::cases() as $channel) {
            $choices[$channel->value] = $channel->label();
        }

        $this->fields
            ->addText('address_hash', [
                'label' => 'Adres-hash',
            ])
            ->setCustomKey(self::FIELD_ADDRESS_HASH)
            ->addSelect('channel', [
                'label' => 'Kanaal',
                'choices' => $choices,
                'allow_null' => 0,
                'return_format' => 'value',
            ])
            ->setCustomKey(self::FIELD_CHANNEL)
        ;
    }

    protected function addFieldsRelations(): void
    {
    }

    protected function addFieldsSettings(): void
    {
    }

    /**
     * @param array<int, string> $caps
     * @param array<int, mixed>  $args
     * @return array<int, string>
     */
    private static function lockEntry(array $caps, string $cap, int $userId, array $args): array
    {
        if ($cap !== 'edit_post' || !isset($args[0]) || get_post_type($args[0]) !== self::$postTypeName) {
            return $caps;
        }

        return ['do_not_allow'];
    }
}
