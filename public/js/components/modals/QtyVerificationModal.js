export default {
  name: "QtyVerificationModal",
  props: {
    show: { type: Boolean, default: false },
    item: { type: Object, default: null },
    po: { type: Object, default: null },
    isAdmin: { type: Boolean, default: false },
    activeTab: { type: String, default: "helper" },
  },
  emits: [
    "close",
    "acknowledge",
    "resolve",
    "save-final-qty",
    "open-detail",
    "open-edit",
  ],
  setup(props, { emit }) {
    const { ref, computed, watch } = Vue;
    const editedQty = ref("");
    const resolutionNote = ref("");
    const isSaving = ref(false);

    const isAdminReview = computed(
      () =>
        props.isAdmin &&
        props.activeTab === "admin" &&
        props.item?.status === "pending_admin",
    );

    const matchedColor = computed(() => {
      if (!props.po || !props.po.colors || !props.item?.color_code) return null;
      return (
        props.po.colors.find(
          (c) =>
            String(c.color_code || "").trim().toLowerCase() ===
            String(props.item.color_code || "").trim().toLowerCase(),
        ) || null
      );
    });

    const currentPhysical = computed(() => {
      if (matchedColor.value) {
        return Number(matchedColor.value.carton_qty) || 0;
      }
      if (props.po?.colors?.length) {
        return props.po.colors.reduce(
          (sum, c) => sum + (Number(c.carton_qty) || 0),
          0,
        );
      }
      return Number(props.item?.physical_qty_snapshot) || 0;
    });

    const currentTarget = computed(() => {
      if (matchedColor.value) {
        return Number(matchedColor.value.total_qty) || 0;
      }
      if (props.po?.colors?.length) {
        return props.po.colors.reduce(
          (sum, c) => sum + (Number(c.total_qty) || 0),
          0,
        );
      }
      return Number(props.item?.target_qty_before) || 0;
    });

    const isOverTarget = computed(
      () => currentPhysical.value > currentTarget.value,
    );

    const qtyDelta = computed(() => {
      if (!props.item) return 0;
      const before = Number(props.item.target_qty_before) || 0;
      const after =
        props.item.target_qty_after !== null &&
        props.item.target_qty_after !== undefined
          ? Number(props.item.target_qty_after)
          : before;
      return after - before;
    });

    watch(
      () => [props.show, props.item],
      ([visible, item]) => {
        if (visible && item) {
          editedQty.value = String(
            matchedColor.value
              ? matchedColor.value.total_qty
              : item.target_qty_before || 0,
          );
          resolutionNote.value = "";
          isSaving.value = false;
        }
      },
      { immediate: true },
    );

    const submitFinalQty = () => {
      const parsed = parseInt(editedQty.value, 10);
      if (isNaN(parsed) || parsed < 0) {
        alert("Masukkan angka qty target final yang valid (>= 0).");
        return;
      }
      emit("save-final-qty", {
        item: props.item,
        po: props.po,
        colorCode: props.item?.color_code || null,
        newQty: parsed,
        note:
          resolutionNote.value.trim() ||
          `Qty target final dikonfirmasi Admin menjadi ${parsed} Ktn`,
      });
    };

    const formatDate = (val) => {
      if (!val) return "-";
      const d = new Date(val);
      if (isNaN(d.getTime())) return String(val);
      return d.toLocaleString("id-ID", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
    };

    return {
      editedQty,
      resolutionNote,
      isSaving,
      isAdminReview,
      matchedColor,
      currentPhysical,
      currentTarget,
      isOverTarget,
      qtyDelta,
      submitFinalQty,
      formatDate,
    };
  },
  template: `
    <div v-if="show && item" class="fixed inset-0 bg-ink-900/70 backdrop-blur-xs flex items-center justify-center p-4 z-50">
      <div class="modal-panel bg-white dark:bg-ink-800 rounded-2xl max-w-md w-full p-4 sm:p-5 shadow-2xl border border-ink-200 dark:border-ink-700 space-y-4">
        
        <!-- Header -->
        <div class="flex items-start justify-between gap-3 pb-3 border-b border-ink-100 dark:border-ink-700">
          <div class="min-w-0">
            <span
              class="inline-block px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase mb-1"
              :class="isAdminReview ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300' : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'"
            >
              {{ isAdminReview ? 'Verifikasi Qty Target (Admin)' : 'Konfirmasi Update Qty (Helper)' }}
            </span>
            <h3 class="font-display text-base sm:text-lg font-bold text-ink-900 dark:text-white truncate">
              PO {{ item.po_number }}
              <span v-if="item.color_code" class="text-indigo-600 dark:text-indigo-400 font-mono">· Col {{ item.color_code }}</span>
            </h3>
            <p class="text-xs text-ink-500 dark:text-ink-400">
              {{ item.buyer }} · Style <span class="font-mono font-semibold">{{ item.style_code }}</span>
            </p>
          </div>
          <button type="button" @click="$emit('close')" class="text-ink-400 hover:text-ink-700 dark:hover:text-white p-1.5 rounded-lg transition shrink-0" aria-label="Tutup">
            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <!-- ADMIN REVIEW MODE -->
        <template v-if="isAdminReview">
          <div class="grid grid-cols-2 gap-2.5">
            <div class="p-3 rounded-xl bg-paper-50 dark:bg-ink-900/60 border border-ink-200 dark:border-ink-700">
              <p class="text-[10px] font-bold uppercase text-ink-400">Target Saat Ini</p>
              <p class="text-xl font-mono font-extrabold text-ink-900 dark:text-white">{{ currentTarget }} <span class="text-xs font-normal">Ktn</span></p>
            </div>
            <div
              class="p-3 rounded-xl border"
              :class="isOverTarget ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-300 dark:border-rose-700' : 'bg-paper-50 dark:bg-ink-900/60 border-ink-200 dark:border-ink-700'"
            >
              <p class="text-[10px] font-bold uppercase" :class="isOverTarget ? 'text-rose-600 dark:text-rose-400' : 'text-ink-400'">
                {{ isOverTarget ? 'Fisik PA4 (OVER!)' : 'Fisik di PA4' }}
              </p>
              <p class="text-xl font-mono font-extrabold" :class="isOverTarget ? 'text-rose-600 dark:text-rose-400' : 'text-ink-900 dark:text-white'">
                {{ currentPhysical }} <span class="text-xs font-normal">Ktn</span>
              </p>
            </div>
          </div>

          <div class="p-3 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 text-xs space-y-1">
            <div class="flex items-center justify-between text-[11px] text-amber-800 dark:text-amber-300 font-semibold">
              <span>Pelapor: {{ item.requested_by }}</span>
              <span class="font-mono text-[10px]">{{ formatDate(item.created_at) }}</span>
            </div>
            <p class="text-ink-700 dark:text-ink-200 leading-relaxed">
              {{ item.request_note || 'Mohon verifikasi qty target final.' }}
            </p>
          </div>

          <div v-if="item.color_code || (po && po.colors && po.colors.length <= 1)" class="space-y-2.5">
            <div>
              <label class="block text-[11px] font-bold uppercase text-ink-500 dark:text-ink-300 mb-1">
                Update Target Qty Final (Karton)
              </label>
              <input
                v-model="editedQty"
                type="number"
                min="0"
                class="w-full px-3 py-2.5 text-base font-mono font-bold bg-white dark:bg-ink-900 border border-ink-300 dark:border-ink-600 rounded-xl text-ink-900 dark:text-white"
              />
            </div>
            <div>
              <label class="block text-[11px] font-bold uppercase text-ink-500 dark:text-ink-300 mb-1">
                Catatan untuk Helper (Opsional)
              </label>
              <input
                v-model="resolutionNote"
                type="text"
                placeholder="Cth: Sudah disesuaikan hasil final produksi"
                class="w-full px-3 py-2 text-xs bg-white dark:bg-ink-900 border border-ink-300 dark:border-ink-600 rounded-xl text-ink-900 dark:text-white"
              />
            </div>
          </div>

          <div class="grid grid-cols-2 gap-2 pt-1">
            <button
              type="button"
              @click="$emit('resolve', item); $emit('close')"
              class="min-h-[44px] px-3 py-2 rounded-xl border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-xs font-bold hover:bg-emerald-100 transition"
            >
              Sudah Sesuai
            </button>
            <button
              v-if="item.color_code || (po && po.colors && po.colors.length <= 1)"
              type="button"
              @click="submitFinalQty"
              class="min-h-[44px] px-3 py-2 rounded-xl bg-hazard-600 hover:bg-hazard-700 text-white text-xs font-bold transition shadow-xs"
            >
              Simpan Qty Final
            </button>
            <button
              v-else
              type="button"
              @click="$emit('open-edit', po); $emit('close')"
              class="min-h-[44px] px-3 py-2 rounded-xl bg-hazard-600 hover:bg-hazard-700 text-white text-xs font-bold transition shadow-xs"
            >
              Buka Edit PO
            </button>
          </div>

          <div class="flex items-center justify-between pt-2 border-t border-ink-100 dark:border-ink-700 text-xs">
            <button
              v-if="po"
              type="button"
              @click="$emit('open-edit', po); $emit('close')"
              class="text-hazard-600 dark:text-hazard-400 font-bold hover:underline"
            >
              Edit PO Lengkap →
            </button>
            <button type="button" @click="$emit('close')" class="text-ink-400 hover:text-ink-600 font-semibold ml-auto">
              Tutup
            </button>
          </div>
        </template>

        <!-- HELPER / CONFIRMATION MODE -->
        <template v-else>
          <div class="grid grid-cols-3 gap-2">
            <div class="p-2.5 rounded-xl bg-paper-50 dark:bg-ink-900/60 border border-ink-200 dark:border-ink-700">
              <p class="text-[10px] font-bold uppercase text-ink-400">Target Awal</p>
              <p class="text-lg font-mono font-bold text-ink-500 dark:text-ink-300">{{ item.target_qty_before }} Ktn</p>
            </div>
            <div class="p-2.5 rounded-xl bg-emerald-50/80 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-700">
              <p class="text-[10px] font-bold uppercase text-emerald-700 dark:text-emerald-300">Target Final</p>
              <p class="text-lg font-mono font-extrabold text-emerald-700 dark:text-emerald-300">
                {{ item.target_qty_after ?? item.target_qty_before }} Ktn
                <span v-if="qtyDelta !== 0" class="text-[10px] block font-bold">
                  ({{ qtyDelta > 0 ? '+' + qtyDelta : qtyDelta }})
                </span>
              </p>
            </div>
            <div
              class="p-2.5 rounded-xl border"
              :class="isOverTarget ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-300 dark:border-rose-700' : 'bg-paper-50 dark:bg-ink-900/60 border-ink-200 dark:border-ink-700'"
            >
              <p class="text-[10px] font-bold uppercase" :class="isOverTarget ? 'text-rose-600 dark:text-rose-400' : 'text-ink-400'">Fisik PA4</p>
              <p class="text-lg font-mono font-bold" :class="isOverTarget ? 'text-rose-600 dark:text-rose-400' : 'text-ink-900 dark:text-white'">
                {{ currentPhysical }} Ktn
              </p>
            </div>
          </div>

          <div class="p-3 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/25 border border-emerald-200 dark:border-emerald-800/60 text-xs space-y-1">
            <div class="flex items-center justify-between text-[11px] text-emerald-800 dark:text-emerald-300 font-semibold">
              <span>Diperbarui oleh: {{ item.resolved_by || 'Admin' }}</span>
              <span class="font-mono text-[10px]">{{ formatDate(item.resolved_at || item.created_at) }}</span>
            </div>
            <p class="text-ink-700 dark:text-ink-200 leading-relaxed">
              {{ item.resolution_note || 'Target qty final sudah diperbarui oleh Admin.' }}
            </p>
          </div>

          <div class="grid grid-cols-2 gap-2 pt-1">
            <button
              v-if="po"
              type="button"
              @click="$emit('open-detail', po); $emit('close')"
              class="min-h-[44px] px-3 py-2 rounded-xl border border-ink-200 dark:border-ink-700 bg-paper-50 dark:bg-ink-900 text-ink-800 dark:text-ink-100 text-xs font-bold hover:bg-ink-100 dark:hover:bg-ink-700 transition"
            >
              Buka Detail PO
            </button>
            <button
              v-if="item.status === 'updated_by_admin'"
              type="button"
              @click="$emit('acknowledge', item); $emit('close')"
              class="min-h-[44px] px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition shadow-xs flex items-center justify-center gap-1.5"
              :class="{ 'col-span-2': !po }"
            >
              <svg class="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.2" d="M5 13l4 4L19 7" />
              </svg>
              <span>Konfirmasi Sudah Dicek</span>
            </button>
          </div>
        </template>

      </div>
    </div>
  `,
};
