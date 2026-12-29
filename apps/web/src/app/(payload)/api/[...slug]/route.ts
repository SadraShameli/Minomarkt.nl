import {
    REST_DELETE,
    REST_GET,
    REST_OPTIONS,
    REST_PATCH,
    REST_POST,
    REST_PUT,
} from '@payloadcms/next/routes';

import { editorOnly } from '~/content/sign-in/editor-only';
import config from '~/payload.config';

export const DELETE = editorOnly(REST_DELETE(config));
export const GET = editorOnly(REST_GET(config));
export const OPTIONS = editorOnly(REST_OPTIONS(config));
export const PATCH = editorOnly(REST_PATCH(config));
export const POST = editorOnly(REST_POST(config));
export const PUT = editorOnly(REST_PUT(config));
