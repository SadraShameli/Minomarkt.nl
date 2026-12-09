<script setup lang="ts">
import { RouterView, useRoute } from "vue-router";

import Modals from "@/components/Modals/Base/Modals.vue";
import Wrapper from "@/layouts/Wrapper.vue";

const route = useRoute();
</script>

<template>
  <div>
    <Wrapper
      :title="route.meta.title"
      :header-button="route.meta.headerButton"
      :preview-site-button="route.meta.previewSiteButton"
      :edit-site-button="route.meta.editSiteButton"
    >
      <RouterView v-slot="{ Component }">
        <Component :is="Component" />
      </RouterView>
    </Wrapper>
    <Modals />
  </div>
</template>
