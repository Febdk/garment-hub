export default {
  name: "QtyVerificationPanel",
  props: {
    verifications: { type: Array, default: () => [] },
    isAdmin: { type: Boolean, default: false },
    activeTab: { type: String, default: "helper" },
  },
  emits: ["open-item", "acknowledge"],
  setup(props, { emit }) {
    const { ref, computed, watch } = Vue;
    const isExpanded = ref(true);
    const isMobileSheetOpen = ref(false);

    const pendingAdminItems = computed(() =>
      props.verifications.filter((v) => v.status === "pending_admin"),
    );

    const updatedForHelperItems = computed(() =>
      props.verifications.filter((v) => v.status === "updated_by_admin"),
    );

    const isAdminMode = computed(
      () => props.isAdmin && props.activeTab === "admin",
    );

    const primaryItems = computed(() =>
      isAdminMode.value ? pendingAdminItems.value : updatedForHelperItems.value,
    );

    const hasAnyItems = computed(
      () =>
        pendingAdminItems.value.length > 0 ||
        updatedForHelperItems.value.length > 0,
    );

    const isOverItem = (item) =>
      (Number(item.physical_qty_snapshot) || 0) >
      (Number(item.target_qty_before) || 0);

    // Tutup sheet mobile otomatis kalau semua request sudah dicek/dikonfirmasi
    watch(
      () => primaryItems.value.length,
      (len) => {
        if (len === 0) isMobileSheetOpen.value = false;
      },
    );

    const openMobileItem = (item) => {
      isMobileSheetOpen.value = false;
      emit("open-item", item);
    };

    return {
      isExpanded,
      isMobileSheetOpen,
      pendingAdminItems,
      updatedForHelperItems,
      isAdminMode,
      primaryItems,
      hasAnyItems,
      isOverItem,
      openMobileItem,
    };
  },
  template: `
    <div v-if="hasAnyItems">
      <!-- DESKTOP: Panel Inline di bawah Filter -->
      <section
        class="hidden md:block rounded-2xl border p-3.5 space-y-2.5 shadow-xs transition-colors"
        :class="isAdminMode
          ? 'border-amber-300/80 dark:border-amber-700/60 bg-amber-50/70 dark:bg-amber-950/25'
          : 'border-emerald-300/80 dark:border-emerald-700/60 bg-emerald-50/70 dark:bg-emerald-950/25'"
        aria-label="Notifikasi update dan verifikasi qty karton"
      >
      <!-- Header Ringkas (Selalu di bawah Filter) -->
      <div class="flex items-center justify-between gap-2">
        <button
          type="button"
          @click="isExpanded = !isExpanded"
          class="flex items-center gap-2 min-w-0 text-left flex-1"
        >
          <span
            class="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
            :class="isAdminMode
              ? 'bg-amber-500/20 text-amber-700 dark:text-amber-300'
              : 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'"
          >
            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
            </svg>
          </span>
          <div class="min-w-0">
            <div class="flex items-center gap-1.5 flex-wrap">
              <h3 class="text-xs font-bold uppercase tracking-wider text-ink-900 dark:text-white">
                {{ isAdminMode ? 'Perlu Verifikasi Qty' : 'Notifikasi Update Qty Karton' }}
              </h3>
              <span
                class="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold text-white"
                :class="isAdminMode ? 'bg-amber-600' : 'bg-emerald-600'"
              >
                {{ primaryItems.length }} PO
              </span>
            </div>
            <p class="text-[11px] text-ink-500 dark:text-ink-400 truncate">
              {{ isAdminMode
                ? 'Klik PO untuk konfirmasi atau update qty final'
                : (updatedForHelperItems.length > 0 ? 'Klik PO untuk buka pop-up konfirmasi dicek' : 'Menunggu pengecekan Admin') }}
            </p>
          </div>
        </button>

        <button
          type="button"
          @click="isExpanded = !isExpanded"
          class="px-2 py-1 rounded-lg text-[11px] font-bold text-ink-600 dark:text-ink-300 hover:bg-black/5 dark:hover:bg-white/10 shrink-0"
        >
          {{ isExpanded ? 'Tutup' : 'Lihat' }}
        </button>
      </div>

      <!-- Daftar Item PO (Klik muncul pop-up konfirmasi) -->
      <div v-if="isExpanded" class="space-y-2">
        <div v-if="primaryItems.length > 0" class="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <button
            v-for="item in primaryItems"
            :key="'qvp-' + item.id"
            type="button"
            @click="$emit('open-item', item)"
            class="text-left p-2.5 rounded-xl bg-white dark:bg-ink-800 border transition flex items-center justify-between gap-2.5 hover:shadow-xs"
            :class="isOverItem(item) && isAdminMode
              ? 'border-rose-400 dark:border-rose-600 hover:border-rose-500'
              : (isAdminMode ? 'border-amber-200 dark:border-amber-800/70 hover:border-amber-500' : 'border-emerald-300 dark:border-emerald-700/70 hover:border-emerald-500')"
          >
            <div class="min-w-0">
              <div class="flex items-center gap-1.5 flex-wrap">
                <span class="font-mono font-bold text-xs text-ink-900 dark:text-white">
                  PO {{ item.po_number }}
                </span>
                <span v-if="item.color_code" class="text-[10px] font-mono font-bold text-indigo-600 dark:text-indigo-400">
                  Col {{ item.color_code }}
                </span>
                <span
                  v-if="isOverItem(item) && isAdminMode"
                  class="px-1.5 py-0.2 rounded text-[9px] font-mono font-bold bg-rose-100 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300"
                >
                  OVER +{{ (Number(item.physical_qty_snapshot) || 0) - (Number(item.target_qty_before) || 0) }}
                </span>
              </div>
              <p class="text-[11px] text-ink-500 dark:text-ink-400 truncate mt-0.5">
                {{ isAdminMode
                  ? ('Target ' + item.target_qty_before + ' · Fisik ' + item.physical_qty_snapshot + ' Ktn')
                  : ('Update: ' + item.target_qty_before + ' → ' + (item.target_qty_after ?? item.target_qty_before) + ' Ktn') }}
              </p>
            </div>

            <span
              class="px-2 py-1 rounded-lg text-[10px] font-bold shrink-0"
              :class="isAdminMode
                ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300'
                : 'bg-emerald-600 text-white'"
            >
              {{ isAdminMode ? 'Cek' : 'Konfirmasi' }}
            </span>
          </button>
        </div>

        <!-- Info Sekunder -->
        <div
          v-if="isAdminMode && updatedForHelperItems.length > 0"
          class="text-[11px] text-ink-500 dark:text-ink-400 flex items-center justify-between pt-1 border-t border-amber-200/70 dark:border-amber-800/50"
        >
          <span>Menunggu konfirmasi dicek oleh Helper:</span>
          <span class="font-mono font-bold text-emerald-600 dark:text-emerald-400">{{ updatedForHelperItems.length }} PO</span>
        </div>

        <div
          v-if="!isAdminMode && pendingAdminItems.length > 0"
          class="pt-1 border-t border-emerald-200/70 dark:border-emerald-800/50 flex items-center gap-1.5 flex-wrap text-[11px]"
        >
          <span class="text-amber-700 dark:text-amber-300 font-semibold">Menunggu Admin ({{ pendingAdminItems.length }}):</span>
          <button
            v-for="p in pendingAdminItems"
            :key="'qvp-pend-' + p.id"
            type="button"
            @click="$emit('open-item', p)"
            class="px-2 py-0.5 rounded-md font-mono font-bold text-[10px] bg-white dark:bg-ink-800 border border-amber-300 dark:border-amber-700 text-ink-700 dark:text-ink-200"
          >
            {{ p.po_number }}{{ p.color_code ? ' (' + p.color_code + ')' : '' }}
          </button>
        </div>
      </div>
    </section>

      <!-- MOBILE: Tombol Notifikasi Mengambang (Hilang jika tidak ada request / sudah dicek semua) -->
      <div v-if="primaryItems.length > 0" class="md:hidden">
        <button
          type="button"
          @click="isMobileSheetOpen = true"
          :style="{
            right: 'max(1rem, env(safe-area-inset-right, 0px))',
            bottom: isAdminMode
              ? 'max(5.25rem, calc(4.25rem + env(safe-area-inset-bottom, 0px)))'
              : 'max(1rem, env(safe-area-inset-bottom, 0px))',
          }"
          class="fixed z-40 flex items-center gap-2 pl-3 pr-3.5 py-2.5 rounded-full shadow-lg border text-white font-bold text-xs transition-transform active:scale-95"
          :class="isAdminMode
            ? 'bg-amber-600 hover:bg-amber-500 border-amber-400/50 shadow-amber-900/30'
            : 'bg-emerald-600 hover:bg-emerald-500 border-emerald-400/50 shadow-emerald-900/30'"
          aria-label="Buka notifikasi verifikasi qty"
        >
          <span class="relative flex h-2.5 w-2.5 shrink-0">
            <span class="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-75"></span>
            <span class="relative inline-flex rounded-full h-2.5 w-2.5 bg-white"></span>
          </span>
          <svg class="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
          </svg>
          <span>{{ isAdminMode ? 'Verify Qty' : 'Update Qty' }}</span>
          <span class="px-1.5 py-0.5 rounded-full bg-black/25 font-mono text-[10px]">
            {{ primaryItems.length }} PO
          </span>
        </button>

        <!-- Sheet Daftar Item Mobile -->
        <div
          v-if="isMobileSheetOpen"
          class="fixed inset-0 z-[55] flex items-end justify-center"
        >
          <div
            class="absolute inset-0 bg-black/60 backdrop-blur-xs"
            @click="isMobileSheetOpen = false"
          ></div>

          <div
            class="relative w-full max-h-[78dvh] overflow-y-auto rounded-t-2xl border-t p-4 space-y-3 shadow-2xl bg-white dark:bg-ink-900"
            :class="isAdminMode
              ? 'border-amber-400/50 dark:border-amber-700/70'
              : 'border-emerald-400/50 dark:border-emerald-700/70'"
          >
            <div class="flex items-center justify-between gap-2 pb-2 border-b border-ink-200 dark:border-ink-700">
              <div class="flex items-center gap-2 min-w-0">
                <span
                  class="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold text-white shrink-0"
                  :class="isAdminMode ? 'bg-amber-600' : 'bg-emerald-600'"
                >
                  {{ primaryItems.length }} PO
                </span>
                <h3 class="text-xs font-bold uppercase tracking-wider text-ink-900 dark:text-white truncate">
                  {{ isAdminMode ? 'Perlu Verifikasi Qty' : 'Notifikasi Update Qty Karton' }}
                </h3>
              </div>
              <button
                type="button"
                @click="isMobileSheetOpen = false"
                class="p-1.5 rounded-lg text-ink-500 hover:text-ink-900 dark:text-ink-400 dark:hover:text-white"
                aria-label="Tutup"
              >
                <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <div class="space-y-2">
              <button
                v-for="item in primaryItems"
                :key="'qvp-mob-' + item.id"
                type="button"
                @click="openMobileItem(item)"
                class="w-full text-left p-3 rounded-xl bg-paper-50 dark:bg-ink-800 border transition flex items-center justify-between gap-2.5"
                :class="isOverItem(item) && isAdminMode
                  ? 'border-rose-400 dark:border-rose-600'
                  : (isAdminMode ? 'border-amber-200 dark:border-amber-800/70' : 'border-emerald-300 dark:border-emerald-700/70')"
              >
                <div class="min-w-0">
                  <div class="flex items-center gap-1.5 flex-wrap">
                    <span class="font-mono font-bold text-xs text-ink-900 dark:text-white">
                      PO {{ item.po_number }}
                    </span>
                    <span v-if="item.color_code" class="text-[10px] font-mono font-bold text-indigo-600 dark:text-indigo-400">
                      Col {{ item.color_code }}
                    </span>
                    <span
                      v-if="isOverItem(item) && isAdminMode"
                      class="px-1.5 py-0.5 rounded text-[9px] font-mono font-bold bg-rose-100 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300"
                    >
                      OVER +{{ (Number(item.physical_qty_snapshot) || 0) - (Number(item.target_qty_before) || 0) }}
                    </span>
                  </div>
                  <p class="text-[11px] text-ink-500 dark:text-ink-400 truncate mt-0.5">
                    {{ isAdminMode
                      ? ('Target ' + item.target_qty_before + ' · Fisik ' + item.physical_qty_snapshot + ' Ktn')
                      : ('Update: ' + item.target_qty_before + ' → ' + (item.target_qty_after ?? item.target_qty_before) + ' Ktn') }}
                  </p>
                </div>

                <span
                  class="px-2.5 py-1.5 rounded-lg text-[10px] font-bold shrink-0"
                  :class="isAdminMode
                    ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300'
                    : 'bg-emerald-600 text-white'"
                >
                  {{ isAdminMode ? 'Cek' : 'Konfirmasi' }}
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  `,
};
