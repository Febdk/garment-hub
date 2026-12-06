import { getStatusBadge, getUrgencyBadgeText } from "../../utils.js";

export default {
  name: "CriticalModal",
  props: {
    show: { type: Boolean, default: false },
    criticalPos: { type: Array, default: () => [] },
    filterUrgentOnly: { type: Boolean, default: false },
  },
  emits: ["close", "open-drawer", "toggle-urgent"],
  setup() {
    const formatDateOnly = (val) => {
      if (!val) return "-";
      return String(val).split("T")[0];
    };
    return { getStatusBadge, getUrgencyBadgeText, formatDateOnly };
  },
  template: `
    <div v-if="show" class="fixed inset-0 bg-ink-900/70 backdrop-blur-xs flex items-center justify-center p-4 z-50">
      <div class="modal-panel bg-white dark:bg-ink-800 rounded-2xl max-w-lg w-full p-4 sm:p-5 shadow-2xl border border-ink-200 dark:border-ink-700 flex flex-col max-h-[88dvh] gap-3">
        
        <!-- Header -->
        <div class="flex items-start justify-between gap-3 pb-3 border-b border-ink-100 dark:border-ink-700 shrink-0">
          <div class="flex items-center gap-2.5 min-w-0">
            <span class="w-8 h-8 rounded-xl bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
              <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
            </span>
            <div class="min-w-0">
              <h3 class="font-display text-base font-bold text-ink-900 dark:text-white flex items-center gap-2">
                <span>Perlu Perhatian</span>
                <span class="px-2 py-0.5 rounded-full text-[11px] font-mono font-bold bg-rose-600 text-white">
                  {{ criticalPos.length }}
                </span>
              </h3>
              <p class="text-[11px] text-ink-500 dark:text-ink-400">
                PO mendekati shipment (H-2 / overdue) atau sedang inspeksi
              </p>
            </div>
          </div>

          <button type="button" @click="$emit('close')" class="text-ink-400 hover:text-ink-700 dark:hover:text-white p-1.5 rounded-lg transition shrink-0" aria-label="Tutup">
            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <!-- Body List -->
        <div class="flex-1 min-h-0 overflow-y-auto space-y-2 pr-0.5">
          <div v-if="criticalPos.length === 0" class="text-center py-8 text-xs font-mono text-ink-400">
            Tidak ada PO yang memerlukan perhatian khusus saat ini.
          </div>

          <button
            v-for="cpo in criticalPos"
            :key="'cm-' + cpo.id"
            type="button"
            @click="$emit('open-drawer', cpo)"
            class="w-full text-left p-3 rounded-xl border border-rose-200/80 dark:border-rose-900/50 bg-rose-50/40 dark:bg-ink-900/60 hover:border-rose-500 transition space-y-1.5"
          >
            <div class="flex items-center justify-between gap-2">
              <span class="font-mono font-bold text-sm text-ink-900 dark:text-white truncate">
                PO {{ cpo.po_number }}
              </span>
              <span class="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-rose-100 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300 shrink-0">
                {{ getUrgencyBadgeText(cpo) }}
              </span>
            </div>
            <div class="flex items-center justify-between gap-2 text-xs text-ink-600 dark:text-ink-300">
              <span class="truncate">{{ cpo.buyer }} · <span class="font-mono">{{ cpo.style_code }}</span></span>
              <span :class="getStatusBadge(cpo.status)" class="text-[9px] shrink-0">{{ cpo.status }}</span>
            </div>
            <div class="flex items-center justify-between text-[11px] font-mono text-ink-400">
              <span>Ship: {{ formatDateOnly(cpo.revised_ex_fty_date || cpo.ex_fty_date) }}</span>
              <span class="text-hazard-600 dark:text-hazard-400 font-bold">Buka Detail →</span>
            </div>
          </button>
        </div>

        <!-- Footer -->
        <div class="pt-3 border-t border-ink-100 dark:border-ink-700 flex items-center justify-between gap-2 shrink-0">
          <button
            type="button"
            @click="$emit('toggle-urgent'); $emit('close')"
            class="px-3 py-2 rounded-xl text-xs font-bold border transition"
            :class="filterUrgentOnly ? 'bg-rose-600 text-white border-rose-600' : 'bg-paper-50 dark:bg-ink-900 text-ink-700 dark:text-ink-200 border-ink-200 dark:border-ink-700'"
          >
            {{ filterUrgentOnly ? 'Matikan Filter Urgent' : 'Filter di Daftar Utama' }}
          </button>
          <button type="button" @click="$emit('close')" class="px-4 py-2 bg-ink-900 dark:bg-ink-700 hover:bg-ink-700 text-white rounded-xl text-xs font-mono font-bold transition">
            Tutup
          </button>
        </div>
      </div>
    </div>
  `,
};
