export const PUBLISHABLE_KEY_SETTING = 'MEDUSA_PUBLISHABLE_KEY';

export const PUBLISHABLE_KEY_QUESTION =
    "SELECT token FROM api_key WHERE type = 'publishable' AND revoked_at IS NULL AND deleted_at IS NULL ORDER BY created_at LIMIT 1";
