import { getLogs } from "../../api.js";

export default {
  name: "AuditTrailModal",
  props: {
    show: Boolean,
  },
  emits: ["close"],
  data() {
    return {
      logs: [],
      isLoading: false,
    };
  },
  watch: {
    show(newVal) {
      if (newVal) {
        this.fetchLogs();
      }
    },
  },
  methods: {
    async fetchLogs() {
      this.isLoading = true;
      try {
        const res = await getLogs();
        if (res.ok) {
          this.logs = await res.json();
        }
      } catch (err) {
        console.error("Gagal memuat audit log:", err);
      } finally {
        this.isLoading = false;
      }
    },
    formatDate(dtStr) {
      if (!dtStr) return "-";
      const d = new Date(dtStr);
      if (isNaN(d.getTime())) return String(dtStr).replace("T", " ").slice(0, 19);
      return d.toLocaleString("id-ID", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      });
    },
  },
  template: `
    <div v-if="show" class="fixed inset-0 bg-ink-900/70 backdrop-blur-xs flex items-center justify-center p-4 z-50">
      <div class="modal-panel bg-white dark:bg-ink-800 rounded-2xl max-w-4xl w-full p-4 sm:p-6 shadow-2xl border border-ink-200 dark:border-ink-700 flex flex-col max-h-[88dvh]">
        
        <!-- Header Modal -->
        <div class="flex justify-between items-start gap-3 pb-3 border-b border-ink-100 dark:border-ink-700 shrink-0">
          <div class="min-w-0">
            <h3 class="font-display text-base sm:text-lg font-bold text-ink-900 dark:text-white">
              Audit Trail &amp; Log Aktivitas Pabrik
            </h3>
            <p class="text-[11px] sm:text-xs font-mono text-ink-400 mt-0.5">Riwayat operasional gudang (waktu lokal perangkat).</p>
          </div>
          <!-- Tombol Silang Close -->
          <button type="button" @click="$emit('close')" class="text-ink-400 hover:text-ink-700 dark:hover:text-white font-bold text-lg p-1.5 cursor-pointer shrink-0" aria-label="Tutup log">
            ✕
          </button>
        </div>

        <!-- Body / Log List -->
        <div class="flex-1 min-h-0 overflow-y-auto py-3">
          <div v-if="isLoading" class="text-center py-10 font-mono text-xs text-ink-400">
            Memuat riwayat aktivitas...
          </div>
          <div v-else-if="logs.length === 0" class="text-center py-10 font-mono text-xs text-ink-400">
            Belum ada catatan aktivitas yang terekam.
          </div>

          <template v-else>
            <!-- Tampilan Mobile (< md): Kartu Ringkas Rapi -->
            <div class="md:hidden space-y-2.5">
              <div
                v-for="log in logs"
                :key="'m-' + log.id"
                class="p-3 rounded-xl border border-ink-200 dark:border-ink-700 bg-paper-50 dark:bg-ink-900/60 space-y-1.5"
              >
                <div class="flex items-center justify-between gap-2 flex-wrap">
                  <div class="flex items-center gap-1.5 min-w-0">
                    <span class="px-2 py-0.5 rounded bg-ink-200/80 dark:bg-ink-700 text-ink-800 dark:text-paper-50 font-mono font-bold text-[10px]">
                      {{ log.username }}
                    </span>
                    <span class="font-mono font-bold text-[11px] text-hazard-600 dark:text-hazard-400">
                      {{ log.action }}
                    </span>
                  </div>
                  <span class="text-[10px] font-mono text-ink-500 dark:text-ink-400 whitespace-nowrap">
                    {{ formatDate(log.created_at) }}
                  </span>
                </div>
                <p class="text-xs text-ink-700 dark:text-ink-200 leading-relaxed break-words">
                  {{ log.details }}
                </p>
              </div>
            </div>

            <!-- Tampilan Desktop (>= md): Tabel -->
            <div class="hidden md:block overflow-x-auto rounded-xl border border-ink-200 dark:border-ink-700">
              <table class="w-full text-left border-collapse text-xs font-mono">
                <thead>
                  <tr class="bg-paper-50 dark:bg-ink-900/80 border-b border-ink-200 dark:border-ink-700 text-[10px] text-ink-400 uppercase tracking-wider">
                    <th class="p-3">Waktu (Lokal)</th>
                    <th class="p-3">User / Akun</th>
                    <th class="p-3">Aksi (Action)</th>
                    <th class="p-3 min-w-[240px]">Detail Keterangan</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-ink-100 dark:divide-ink-700/60">
                  <tr v-for="log in logs" :key="log.id" class="hover:bg-paper-50/60 dark:hover:bg-ink-700/20 transition">
                    <td class="p-3 whitespace-nowrap text-ink-500 dark:text-ink-400">
                      {{ formatDate(log.created_at) }}
                    </td>
                    <td class="p-3 whitespace-nowrap">
                      <span class="px-2 py-0.5 rounded bg-ink-100 dark:bg-ink-700 text-ink-800 dark:text-paper-50 font-bold text-[10px]">
                        {{ log.username }}
                      </span>
                    </td>
                    <td class="p-3 whitespace-nowrap font-bold text-hazard-600 dark:text-hazard-400">
                      {{ log.action }}
                    </td>
                    <td class="p-3 text-ink-700 dark:text-ink-300 break-words">
                      {{ log.details }}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </template>
        </div>

        <!-- Footer Modal -->
        <div class="pt-3 border-t border-ink-100 dark:border-ink-700 flex justify-between items-center gap-2 shrink-0">
          <span class="text-[11px] font-mono text-ink-400">Menampilkan hingga 100 log terbaru.</span>
          <button type="button" @click="$emit('close')" class="px-4 py-2 bg-ink-900 dark:bg-ink-700 hover:bg-ink-700 text-white rounded-xl text-xs font-mono font-bold transition cursor-pointer">
            Tutup
          </button>
        </div>

      </div>
    </div>
  `,
};
