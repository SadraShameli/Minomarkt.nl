<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\PostTypes;

use App\Admin\Action\RiskLevel;
use App\Admin\Audit\AuditOutcome;
use App\Core\Content\PostStatus;
use App\ThirdParty\ACF\Base\BasePostType;

final class PostTypeAdminAction extends BasePostType
{
    public const FIELD_ACTION = 'field_mino_admin_action_action';

    public const FIELD_ACTOR_CHANNEL = 'field_mino_admin_action_actor_channel';

    public const FIELD_ACTOR_PLATFORM = 'field_mino_admin_action_actor_platform';

    public const FIELD_ACTOR_EXTERNAL_ID = 'field_mino_admin_action_actor_external_id';

    public const FIELD_ACTOR_DISPLAY_NAME = 'field_mino_admin_action_actor_display_name';

    public const FIELD_RISK = 'field_mino_admin_action_risk';

    public const FIELD_OUTCOME = 'field_mino_admin_action_outcome';

    public const FIELD_SUMMARY = 'field_mino_admin_action_summary';

    public const FIELD_PAYLOAD = 'field_mino_admin_action_payload';

    public const FIELD_OCCURRED_AT = 'field_mino_admin_action_occurred_at';

    public const OUTCOME_META = 'outcome';

    public const POST_STATUS = PostStatus::Private->value;

    private const MANAGE_CAPABILITY = 'manage_options';

    public static string $postTypeName = 'mino_admin_action';

    public static string $pluralName = 'Beheeracties';

    public static string $singularName = 'Beheeractie';

    public static string $slug = 'mino-admin-action';

    public static string $menuIcon = 'dashicons-shield';

    public static bool $showInRest = false;

    public static bool $excludeFromSearch = true;

    public static bool $showInNavMenus = false;

    /** @var array<string, string> */
    public static array $capabilities = [
        'create_posts' => 'do_not_allow',
        'delete_others_posts' => self::MANAGE_CAPABILITY,
        'delete_posts' => self::MANAGE_CAPABILITY,
        'delete_private_posts' => self::MANAGE_CAPABILITY,
        'delete_published_posts' => self::MANAGE_CAPABILITY,
        'edit_others_posts' => self::MANAGE_CAPABILITY,
        'edit_posts' => self::MANAGE_CAPABILITY,
        'edit_private_posts' => self::MANAGE_CAPABILITY,
        'edit_published_posts' => self::MANAGE_CAPABILITY,
        'publish_posts' => 'do_not_allow',
        'read' => self::MANAGE_CAPABILITY,
        'read_private_posts' => self::MANAGE_CAPABILITY,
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
        $riskChoices = [];
        foreach (RiskLevel::cases() as $risk) {
            $riskChoices[$risk->value] = $risk->value;
        }

        $outcomeChoices = [];
        foreach (AuditOutcome::cases() as $outcome) {
            $outcomeChoices[$outcome->value] = $outcome->value;
        }

        $this->fields
            ->addText('action', ['label' => 'Actie'])
            ->setCustomKey(self::FIELD_ACTION)
            ->addText('actor_channel', ['label' => 'Kanaal'])
            ->setCustomKey(self::FIELD_ACTOR_CHANNEL)
            ->addText('actor_platform', ['label' => 'Platform'])
            ->setCustomKey(self::FIELD_ACTOR_PLATFORM)
            ->addText('actor_external_id', ['label' => 'Actor-ID'])
            ->setCustomKey(self::FIELD_ACTOR_EXTERNAL_ID)
            ->addText('actor_display_name', ['label' => 'Actor'])
            ->setCustomKey(self::FIELD_ACTOR_DISPLAY_NAME)
            ->addSelect('risk', [
                'label' => 'Risico',
                'choices' => $riskChoices,
                'allow_null' => 0,
                'return_format' => 'value',
            ])
            ->setCustomKey(self::FIELD_RISK)
            ->addSelect(self::OUTCOME_META, [
                'label' => 'Resultaat',
                'choices' => $outcomeChoices,
                'allow_null' => 0,
                'return_format' => 'value',
            ])
            ->setCustomKey(self::FIELD_OUTCOME)
            ->addTextarea('summary', ['label' => 'Samenvatting'])
            ->setCustomKey(self::FIELD_SUMMARY)
            ->addTextarea('payload', ['label' => 'Gegevens (JSON)'])
            ->setCustomKey(self::FIELD_PAYLOAD)
            ->addDateTimePicker('occurred_at', [
                'label' => 'Tijdstip',
                'return_format' => 'Y-m-d H:i:s',
            ])
            ->setCustomKey(self::FIELD_OCCURRED_AT)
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
        if (!in_array($cap, ['edit_post', 'delete_post'], true) || !isset($args[0]) || get_post_type($args[0]) !== self::$postTypeName) {
            return $caps;
        }

        return ['do_not_allow'];
    }
}
