export default {
  name: "CartonSummaryModal",
  props: {
    show: { type: Boolean, default: false },
    mode: { type: String, default: "in" }, // 'in' | 'out'
    pos: { type: Array, default: () => [] },
    stats: { type: Object, default: () => ({}) },
    totalOutCartons: { type: Number, default: 0 },
  },
  emits: ["close", "open-po", "switch-mode"],
  setup(props) {
    const { ref, computed, watch } = Vue;
    const selectedBuyer = ref("");

    watch(
      () => [props.show, props.mode],
      () => {
        selectedBuyer.value = "";
      },
    );

    const getPoFisik = (po) =>
      po.colors && po.colors.length > 0
        ? po.colors.reduce((sum, c) => sum + (Number(c.carton_qty) || 0), 0)
        : 0;

    const getPoTarget = (po) =>
      po.colors && po.colors.length > 0
        ? po.colors.reduce((sum, c) => sum + (Number(c.total_qty) || 0), 0)
        : Number(po.total_qty) || 0;

    const getPoRacks = (po) => {
      if (!po.colors || po.colors.length === 0) return "-";
      const racks = po.colors
        .map((c) => c.rack_location)
        .filter((r) => r && r.trim() !== "" && r.trim().toUpperCase() !== "BELUM SET");
      return racks.length > 0 ? [...new Set(racks)].join(", ") : "BELUM SET";
    };

    const baseRows = computed(() => {
      if (props.mode === "out") {
        return props.pos
          .filter((po) => (Number(po.qty_out) || 0) > 0)
          .map((po) => ({
            po,
            qty: Number(po.qty_out) || 0,
            fisik: getPoFisik(po),
            target: getPoTarget(po),
            racks: getPoRacks(po),
          }))
          .sort((a, b) => b.qty - a.qty);
      }
      return props.pos
        .map((po) => ({
          po,
          qty: getPoFisik(po),
          fisik: getPoFisik(po),
          target: getPoTarget(po),
          racks: getPoRacks(po),
        }))
        .filter((r) => r.qty > 0)
        .sort((a, b) => b.qty - a.qty);
    });

    const buyerBreakdown = computed(() => {
      const map = new Map();
      for (const r of baseRows.value) {
        const name = r.po.buyer || "Lainnya";
        map.set(name, (map.get(name) || 0) + r.qty);
      }
      return [...map.entries()]
        .map(([name, total]) => ({ name, total }))
        .sort((a, b) => b.total - a.total);
    });

    const visibleRows = computed(() => {
      if (!selectedBuyer.value) return baseRows.value;
      return baseRows.value.filter((r) => r.po.buyer === selectedBuyer.value);
    });

    const totalActual = computed(
      () => Number(props.stats?.total_actual_cartons) || 0,
    );
    const totalTarget = computed(
      () => Number(props.stats?.total_target_cartons) || 0,
    );
    const totalOut = computed(
      () => props.stats?.total_out_cartons ?? props.totalOutCartons ?? 0,
    );
    const pctRealisasi = computed(() =>
      totalTarget.value > 0
        ? Math.min(100, Math.round((totalActual.value / totalTarget.value) * 100))
        : 0,
    );

    return {
      selectedBuyer,
      baseRows,
      buyerBreakdown,
      visibleRows,
      totalActual,
      totalTarget,
      totalOut,
      pctRealisasi,
    };
  },
  template: `
    <div v-if="show" class="fixed inset-0 bg-ink-900/70 backdrop-blur-xs flex items-center justify-center p-4 z-50">
      <div class="modal-panel bg-white dark:bg-ink-800 rounded-2xl max-w-3xl w-full p-4 sm:p-5 shadow-2xl border border-ink-200 dark:border-ink-700 flex flex-col max-h-[88dvh] gap-3">
        
        <!-- Header -->
        <div class="flex items-start justify-between gap-3 pb-3 border-b border-ink-100 dark:border-ink-700 shrink-0">
          <div class="min-w-0 space-y-1">
            <h3 class="font-display text-base sm:text-lg font-bold text-ink-900 dark:text-white">
              {{ mode === 'out' ? 'Ringkasan Karton Keluar (PA4 → PA3)' : 'Ringkasan Karton Masuk (Gudang PA4)' }}
            </h3>
            <div class="inline-flex p-0.5 rounded-lg bg-paper-100 dark:bg-ink-900 border border-ink-200 dark:border-ink-700">
              <button
                type="button"
                @click="$emit('switch-mode', 'in')"
                class="px-2.5 py-1 rounded-md text-[11px] font-bold transition"
                :class="mode === 'in' ? 'bg-white dark:bg-ink-700 text-indigo-600 dark:text-indigo-300 shadow-xs' : 'text-ink-500 dark:text-ink-400'"
              >
                Masuk PA4
              </button>
              <button
                type="button"
                @click="$emit('switch-mode', 'out')"
                class="px-2.5 py-1 rounded-md text-[11px] font-bold transition"
                :class="mode === 'out' ? 'bg-white dark:bg-ink-700 text-amber-600 dark:text-amber-300 shadow-xs' : 'text-ink-500 dark:text-ink-400'"
              >
                Keluar ke PA3
              </button>
            </div>
          </div>

          <button type="button" @click="$emit('close')" class="text-ink-400 hover:text-ink-700 dark:hover:text-white p-1.5 rounded-lg transition shrink-0" aria-label="Tutup ringkasan">
            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <!-- Ringkasan Angka -->
        <div class="grid grid-cols-3 gap-2 shrink-0">
          <template v-if="mode === 'in'">
            <div class="p-2.5 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200/70 dark:border-indigo-800/50">
              <p class="text-[10px] font-bold uppercase text-indigo-600 dark:text-indigo-300">Fisik di PA4</p>
              <p class="text-lg sm:text-xl font-mono font-extrabold text-ink-900 dark:text-white">{{ totalActual }}</p>
            </div>
            <div class="p-2.5 rounded-xl bg-paper-50 dark:bg-ink-900/50 border border-ink-200 dark:border-ink-700">
              <p class="text-[10px] font-bold uppercase text-ink-500 dark:text-ink-400">Total Target</p>
              <p class="text-lg sm:text-xl font-mono font-extrabold text-ink-900 dark:text-white">{{ totalTarget }}</p>
            </div>
            <div class="p-2.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-800/50">
              <p class="text-[10px] font-bold uppercase text-emerald-700 dark:text-emerald-300">Realisasi</p>
              <p class="text-lg sm:text-xl font-mono font-extrabold text-emerald-600 dark:text-emerald-400">{{ pctRealisasi }}%</p>
            </div>
          </template>
          <template v-else>
            <div class="p-2.5 rounded-xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50">
              <p class="text-[10px] font-bold uppercase text-amber-700 dark:text-amber-300">Keluar ke PA3</p>
              <p class="text-lg sm:text-xl font-mono font-extrabold text-amber-600 dark:text-amber-400">{{ totalOut }}</p>
            </div>
            <div class="p-2.5 rounded-xl bg-paper-50 dark:bg-ink-900/50 border border-ink-200 dark:border-ink-700">
              <p class="text-[10px] font-bold uppercase text-ink-500 dark:text-ink-400">Sisa di PA4</p>
              <p class="text-lg sm:text-xl font-mono font-extrabold text-ink-900 dark:text-white">{{ totalActual }}</p>
            </div>
            <div class="p-2.5 rounded-xl bg-paper-50 dark:bg-ink-900/50 border border-ink-200 dark:border-ink-700">
              <p class="text-[10px] font-bold uppercase text-ink-500 dark:text-ink-400">Total PO</p>
              <p class="text-lg sm:text-xl font-mono font-extrabold text-ink-900 dark:text-white">{{ baseRows.length }}</p>
            </div>
          </template>
        </div>

        <!-- Filter Cepat per Buyer -->
        <div v-if="buyerBreakdown.length > 0" class="flex items-center gap-1.5 overflow-x-auto pb-1 shrink-0 scrollbar-hide">
          <button
            type="button"
            @click="selectedBuyer = ''"
            class="px-2.5 py-1 rounded-full text-[11px] font-bold border whitespace-nowrap transition shrink-0"
            :class="!selectedBuyer ? 'bg-ink-900 text-white border-ink-900 dark:bg-white dark:text-ink-900 dark:border-white' : 'bg-paper-50 dark:bg-ink-900 text-ink-600 dark:text-ink-300 border-ink-200 dark:border-ink-700'"
          >
            Semua ({{ baseRows.length }})
          </button>
          <button
            v-for="b in buyerBreakdown"
            :key="b.name"
            type="button"
            @click="selectedBuyer = selectedBuyer === b.name ? '' : b.name"
            class="px-2.5 py-1 rounded-full text-[11px] font-bold border whitespace-nowrap transition shrink-0"
            :class="selectedBuyer === b.name ? 'bg-hazard-600 text-white border-hazard-600' : 'bg-paper-50 dark:bg-ink-900 text-ink-600 dark:text-ink-300 border-ink-200 dark:border-ink-700'"
          >
            {{ b.name }}: <span class="font-mono">{{ b.total }}</span>
          </button>
        </div>

        <!-- Daftar PO -->
        <div class="flex-1 min-h-0 overflow-y-auto space-y-2 pr-0.5">
          <div v-if="visibleRows.length === 0" class="text-center py-8 text-xs font-mono text-ink-400">
            {{ mode === 'out' ? 'Belum ada karton keluar ke PA3.' : 'Belum ada stok karton fisik di PA4.' }}
          </div>

          <template v-else>
            <!-- Mobile Card List (< md) -->
            <div class="md:hidden space-y-2">
              <button
                v-for="r in visibleRows"
                :key="'sum-m-' + r.po.id"
                type="button"
                @click="$emit('open-po', r.po)"
                class="w-full text-left p-3 rounded-xl border transition space-y-1"
                :class="mode === 'in' && r.fisik > r.target
                  ? 'border-rose-400 dark:border-rose-600 bg-rose-50/50 dark:bg-rose-950/30'
                  : 'border-ink-200 dark:border-ink-700 bg-paper-50 dark:bg-ink-900/60 hover:border-hazard-500'"
              >
                <div class="flex items-center justify-between gap-2">
                  <span class="font-mono font-bold text-xs text-ink-900 dark:text-white truncate">
                    PO {{ r.po.po_number }}
                  </span>
                  <span
                    class="px-2 py-0.5 rounded font-mono font-bold text-[11px] shrink-0"
                    :class="mode === 'out'
                      ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                      : (r.fisik > r.target ? 'bg-rose-600 text-white' : 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300')"
                  >
                    {{ mode === 'out' ? r.qty + ' Ktn Keluar' : r.fisik + ' / ' + r.target + ' Ktn' }}
                  </span>
                </div>
                <div class="flex items-center justify-between gap-2 text-[11px] text-ink-500 dark:text-ink-400">
                  <span class="truncate">{{ r.po.buyer }} · {{ r.po.style_code }}</span>
                  <span class="font-mono shrink-0">Rak: {{ r.racks }}</span>
                </div>
              </button>
            </div>

            <!-- Desktop Table (>= md) -->
            <div class="hidden md:block overflow-x-auto rounded-xl border border-ink-200 dark:border-ink-700">
              <table class="w-full text-left border-collapse text-xs font-mono">
                <thead>
                  <tr class="bg-paper-50 dark:bg-ink-900/80 border-b border-ink-200 dark:border-ink-700 text-[10px] text-ink-400 uppercase tracking-wider">
                    <th class="p-2.5">PO &amp; Style</th>
                    <th class="p-2.5">Buyer</th>
                    <th class="p-2.5">Lokasi Rak</th>
                    <th class="p-2.5 text-right">{{ mode === 'out' ? 'Keluar (ke PA3)' : 'Fisik / Target' }}</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-ink-100 dark:divide-ink-700/60">
                  <tr
                    v-for="r in visibleRows"
                    :key="'sum-d-' + r.po.id"
                    @click="$emit('open-po', r.po)"
                    class="hover:bg-paper-100 dark:hover:bg-ink-700/40 cursor-pointer transition"
                  >
                    <td class="p-2.5">
                      <div class="font-bold text-ink-900 dark:text-white">{{ r.po.po_number }}</div>
                      <div class="text-[10px] text-ink-400">Style {{ r.po.style_code }}</div>
                    </td>
                    <td class="p-2.5 text-ink-700 dark:text-ink-200">{{ r.po.buyer }}</td>
                    <td class="p-2.5 text-ink-500 dark:text-ink-400">{{ r.racks }}</td>
                    <td class="p-2.5 text-right font-bold">
                      <span v-if="mode === 'out'" class="text-amber-600 dark:text-amber-400">
                        {{ r.qty }} Ktn <span class="text-[10px] text-ink-400 font-normal">(Sisa {{ r.fisik }})</span>
                      </span>
                      <span v-else :class="r.fisik > r.target ? 'text-rose-600 dark:text-rose-400' : 'text-indigo-600 dark:text-indigo-300'">
                        {{ r.fisik }} <span class="text-ink-400 font-normal">/ {{ r.target }} Ktn</span>
                        <span v-if="r.fisik > r.target" class="ml-1 px-1.5 py-0.5 rounded bg-rose-600 text-white text-[9px]">OVER</span>
                      </span>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </template>
        </div>

        <!-- Footer -->
        <div class="pt-2.5 border-t border-ink-100 dark:border-ink-700 flex items-center justify-between gap-2 shrink-0">
          <span class="text-[11px] font-mono text-ink-400">Klik baris PO untuk buka detail</span>
          <button type="button" @click="$emit('close')" class="px-4 py-2 bg-ink-900 dark:bg-ink-700 hover:bg-ink-700 text-white rounded-xl text-xs font-mono font-bold transition">
            Tutup
          </button>
        </div>
      </div>
    </div>
  `,
};
