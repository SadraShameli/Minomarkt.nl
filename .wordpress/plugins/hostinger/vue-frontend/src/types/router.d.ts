import "vue-router";

import type { HeaderButton } from "@/types";

declare module "vue-router" {
	interface RouteMeta {
		title?: string;
		headerButton?: HeaderButton;
		previewSiteButton?: HeaderButton;
		editSiteButton?: HeaderButton;
	}
}
