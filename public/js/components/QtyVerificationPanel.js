export default {
  name: "QtyVerificationPanel",
  props: {
    verifications: { type: Array, default: () => [] },
    isAdmin: { type: Boolean, default: false },
    activeTab: { type: String, default: "helper" },
  },
  emits: ["open-po", "resolve", "acknowledge"],
  setup(props) {
    const { computed } = Vue;

    const pendingAdminItems = computed(() =>
      props.verifications.filter((v) => v.status === "pending_admin"),
    );

    const updatedForHelperItems = computed(() =>
      props.verifications.filter((v) => v.status === "updated_by_admin"),
    );

    const isAdminMode = computed(
      () => props.isAdmin && props.activeTab === "admin",
    );

    const hasAnyItems = computed(
      () =>
        pendingAdminItems.value.length > 0 ||
        updatedForHelperItems.value.length > 0,
    );

    return {
      pendingAdminItems,
      updatedForHelperItems,
      isAdminMode,
      hasAnyItems,
    };
  },
  template: `
    <section
      v-if="hasAnyItems"
      class="rounded-2xl border border-amber-300/70 dark:border-amber-700/50 bg-amber-50/70 dark:bg-amber-950/20 p-4 space-y-3 shadow-xs"
      aria-label="Antrean verifikasi qty target"
    >
      <!-- ADMIN VIEW: Perlu Verifikasi Qty -->
      <template v-if="isAdminMode">
        <div class="flex items-center justify-between gap-2">
          <div class="flex items-center gap-2 min-w-0">
            <span class="w-7 h-7 rounded-lg bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
              <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
            </span>
            <div class="min-w-0">
              <h3 class="text-xs font-bold uppercase tracking-wider text-ink-900 dark:text-white">
                Perlu Verifikasi Qty
              </h3>
              <p class="text-[11px] text-ink-500 dark:text-ink-400 truncate">
                Klik item untuk langsung buka &amp; update PO terkait
              </p>
            </div>
          </div>
          <span class="px-2 py-0.5 rounded-full text-[11px] font-mono font-bold bg-amber-500 text-white shrink-0">
            {{ pendingAdminItems.length }}
          </span>
        </div>

        <div v-if="pendingAdminItems.length === 0" class="text-xs text-ink-500 dark:text-ink-400 italic py-1">
          Tidak ada permintaan baru dari helper.
        </div>

        <ul v-else class="space-y-2 max-h-60 overflow-y-auto pr-0.5">
          <li v-for="item in pendingAdminItems" :key="'qvr-a-' + item.id">
            <div
              @click="$emit('open-po', item)"
              @keydown.enter="$emit('open-po', item)"
              role="button"
              tabindex="0"
              class="w-full text-left p-2.5 rounded-xl bg-white dark:bg-ink-800 border border-amber-200 dark:border-amber-800/60 hover:border-amber-500 transition cursor-pointer space-y-1.5"
            >
              <div class="flex items-center justify-between gap-2">
                <span class="font-mono font-bold text-xs text-ink-900 dark:text-white truncate">
                  PO {{ item.po_number }}
                  <span v-if="item.color_code" class="text-indigo-600 dark:text-indigo-400">· Col {{ item.color_code }}</span>
                </span>
                <span class="text-[10px] font-mono text-amber-700 dark:text-amber-300 bg-amber-100 dark:bg-amber-900/50 px-1.5 py-0.5 rounded shrink-0">
                  Target {{ item.target_qty_before }} · Fisik {{ item.physical_qty_snapshot }}
                </span>
              </div>
              <p class="text-[11px] text-ink-600 dark:text-ink-300 line-clamp-2">
                {{ item.request_note || 'Mohon cek & konfirmasi qty target final' }}
              </p>
              <div class="flex items-center justify-between gap-2 pt-0.5">
                <span class="text-[10px] font-mono text-ink-400">Oleh: {{ item.requested_by }}</span>
                <div class="flex items-center gap-1.5">
                  <button
                    type="button"
                    @click.stop="$emit('resolve', item)"
                    class="px-2 py-1 rounded-lg text-[10px] font-bold bg-emerald-50 hover:bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 transition"
                    title="Tandai qty saat ini sudah final tanpa edit"
                  >
                    Sudah Sesuai
                  </button>
                  <span class="text-[10px] font-bold text-hazard-600 dark:text-hazard-400">Edit PO →</span>
                </div>
              </div>
            </div>
          </li>
        </ul>

        <div v-if="updatedForHelperItems.length > 0" class="pt-2 border-t border-amber-200/70 dark:border-amber-800/50 flex items-center justify-between text-[11px] text-ink-500 dark:text-ink-400">
          <span>Menunggu konfirmasi helper:</span>
          <span class="font-mono font-bold text-emerald-600 dark:text-emerald-400">{{ updatedForHelperItems.length }} PO</span>
        </div>
      </template>

      <!-- HELPER VIEW: Qty Diperbarui Admin & Menunggu Admin -->
      <template v-else>
        <div class="flex items-center justify-between gap-2">
          <div class="flex items-center gap-2 min-w-0">
            <span class="w-7 h-7 rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
              </svg>
            </span>
            <div class="min-w-0">
              <h3 class="text-xs font-bold uppercase tracking-wider text-ink-900 dark:text-white">
                Update Qty Target
              </h3>
              <p class="text-[11px] text-ink-500 dark:text-ink-400 truncate">
                Klik item untuk langsung buka PO
              </p>
            </div>
          </div>
          <span v-if="updatedForHelperItems.length > 0" class="px-2 py-0.5 rounded-full text-[11px] font-mono font-bold bg-emerald-600 text-white shrink-0">
            {{ updatedForHelperItems.length }}
          </span>
        </div>

        <ul v-if="updatedForHelperItems.length > 0" class="space-y-2 max-h-56 overflow-y-auto pr-0.5">
          <li v-for="item in updatedForHelperItems" :key="'qvr-h-' + item.id">
            <div
              @click="$emit('open-po', item)"
              @keydown.enter="$emit('open-po', item)"
              role="button"
              tabindex="0"
              class="w-full text-left p-2.5 rounded-xl bg-white dark:bg-ink-800 border border-emerald-300 dark:border-emerald-700/60 hover:border-emerald-500 transition cursor-pointer space-y-1.5"
            >
              <div class="flex items-center justify-between gap-2">
                <span class="font-mono font-bold text-xs text-ink-900 dark:text-white truncate">
                  PO {{ item.po_number }}
                  <span v-if="item.color_code" class="text-indigo-600 dark:text-indigo-400">· Col {{ item.color_code }}</span>
                </span>
                <span class="text-[10px] font-mono font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-100 dark:bg-emerald-900/50 px-1.5 py-0.5 rounded shrink-0">
                  {{ item.target_qty_before }} → {{ item.target_qty_after ?? item.target_qty_before }} Ktn
                </span>
              </div>
              <p class="text-[11px] text-ink-600 dark:text-ink-300 line-clamp-2">
                {{ item.resolution_note || 'Qty target final sudah diperbarui Admin' }}
              </p>
              <div class="flex items-center justify-between gap-2 pt-0.5">
                <span class="text-[10px] font-mono text-ink-400">Admin: {{ item.resolved_by || 'Admin' }}</span>
                <button
                  type="button"
                  @click.stop="$emit('acknowledge', item)"
                  class="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-emerald-600 hover:bg-emerald-500 text-white transition"
                >
                  Konfirmasi Dicek
                </button>
              </div>
            </div>
          </li>
        </ul>

        <div v-if="pendingAdminItems.length > 0" class="pt-2 border-t border-amber-200/70 dark:border-amber-800/50 space-y-1.5">
          <div class="flex items-center justify-between text-[11px] text-amber-700 dark:text-amber-300 font-semibold">
            <span>Menunggu verifikasi Admin:</span>
            <span class="font-mono font-bold">{{ pendingAdminItems.length }} PO</span>
          </div>
          <div class="flex flex-wrap gap-1.5">
            <button
              v-for="item in pendingAdminItems"
              :key="'qvr-p-' + item.id"
              type="button"
              @click="$emit('open-po', item)"
              class="px-2 py-1 rounded-lg text-[10px] font-mono font-bold bg-white dark:bg-ink-800 border border-amber-200 dark:border-amber-700/60 text-ink-700 dark:text-ink-200 hover:border-amber-500 transition"
            >
              {{ item.po_number }}{{ item.color_code ? ' (' + item.color_code + ')' : '' }}
            </button>
          </div>
        </div>
      </template>
    </section>
  `,
};
