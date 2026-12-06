import { transferCartons } from "../../api.js";

const { ref, computed, watch } = Vue;

// Modal pindah karton yang salah masuk PO.
// Kasus lapangan: dalam 1 rak ada 1-2 karton milik PO lain.
export default {
  name: "CartonTransferModal",
  props: {
    show: { type: Boolean, default: false },
    po: { type: Object, default: null },
    pos: { type: Array, default: () => [] },
  },
  emits: ["close", "success"],
  setup(props, { emit }) {
    const fromColorId = ref("");
    const toPOId = ref("");
    const toColorId = ref("");
    const quantity = ref("");
    const notes = ref("");
    const isSubmitting = ref(false);

    const reset = () => {
      fromColorId.value = "";
      toPOId.value = "";
      toColorId.value = "";
      quantity.value = "";
      notes.value = "";
    };

    watch(
      () => props.show,
      (val) => {
        if (val) {
          reset();
          if (props.po && props.po.colors && props.po.colors.length === 1) {
            fromColorId.value = String(props.po.colors[0].id);
          }
        }
      },
    );

    const fromColors = computed(() => {
      const colors = (props.po && props.po.colors) || [];
      return colors.filter((c) => (Number(c.carton_qty) || 0) > 0);
    });

    const selectedFromColor = computed(() => {
      const colors = (props.po && props.po.colors) || [];
      return colors.find((c) => String(c.id) === String(fromColorId.value)) || null;
    });

    // Semua PO, termasuk PO itu sendiri — keliru bisa berupa salah grouping
    // color (PO sama tapi warna beda) maupun salah PO (karton nyampur di PO lain).
    // PO yang sedang dibuka ditaruh paling atas supaya mudah dipilih.
    const destinationPOs = computed(() => {
      const all = props.pos || [];
      if (!props.po) return all;
      const current = all.find((p) => String(p.id) === String(props.po.id));
      if (!current) return all;
      return [current, ...all.filter((p) => String(p.id) !== String(props.po.id))];
    });

    const destinationColors = computed(() => {
      const target = (props.pos || []).find(
        (p) => String(p.id) === String(toPOId.value),
      );
      const colors = (target && target.colors) || [];
      // Kalau tujuan adalah PO yang sama, sembunyikan warna asal supaya
      // tidak bisa memilih warna yang sama (tidak ada efek).
      const isSamePO = props.po && String(target && target.id) === String(props.po.id);
      if (isSamePO) {
        return colors.filter(
          (c) => String(c.id) !== String(fromColorId.value || "-"),
        );
      }
      return colors;
    });

    const selectedToColor = computed(() =>
      destinationColors.value.find((c) => String(c.id) === String(toColorId.value)) || null,
    );

    const selectedToPO = computed(
      () =>
        (props.pos || []).find((p) => String(p.id) === String(toPOId.value)) || null,
    );

    const maxQty = computed(() =>
      selectedFromColor.value ? Number(selectedFromColor.value.carton_qty) || 0 : 0,
    );

    watch(toPOId, () => {
      toColorId.value = "";
    });

    // Warna asal berubah saat tujuan PO yang sama: warna asal disembunyikan,
    // jadi pastikan warna tujuan tidak tertinggal menunjuk warna yang sama.
    watch(fromColorId, (newVal) => {
      if (String(toColorId.value) === String(newVal)) toColorId.value = "";
    });

    const handleSubmit = async () => {
      if (!fromColorId.value) {
        alert("Pilih warna asal (karton yang salah) terlebih dahulu.");
        return;
      }
      if (!toPOId.value || !toColorId.value) {
        alert("Pilih PO dan warna tujuan yang benar.");
        return;
      }
      if (String(fromColorId.value) === String(toColorId.value)) {
        alert("Warna asal dan warna tujuan harus berbeda.");
        return;
      }
      const qty = parseInt(quantity.value, 10);
      if (!qty || qty <= 0) {
        alert("Jumlah karton yang dipindah harus lebih dari 0.");
        return;
      }
      if (qty > maxQty.value) {
        alert(
          `Fisik warna asal hanya ${maxQty.value} karton, tidak cukup untuk memindah ${qty}.`,
        );
        return;
      }

      isSubmitting.value = true;
      try {
        const res = await transferCartons({
          from_color_id: Number(fromColorId.value),
          to_color_id: Number(toColorId.value),
          quantity: qty,
          notes: notes.value,
        });
        const data = await res.json();
        if (res.ok) {
          emit("success", data.message);
          emit("close");
        } else {
          alert("Gagal: " + (data.error || "Tidak dapat memindahkan karton."));
        }
      } catch (e) {
        console.error("Error transfer karton:", e);
        alert("Terjadi kesalahan koneksi server.");
      } finally {
        isSubmitting.value = false;
      }
    };

    return {
      fromColorId,
      toPOId,
      toColorId,
      quantity,
      notes,
      isSubmitting,
      fromColors,
      selectedFromColor,
      destinationPOs,
      destinationColors,
      selectedToColor,
      selectedToPO,
      maxQty,
      handleSubmit,
    };
  },
  template: `
    <div v-if="show && po" class="fixed inset-0 z-[70] flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div class="absolute inset-0 bg-black/70 backdrop-blur-sm" @click="$emit('close')"></div>

      <div class="modal-panel relative w-full sm:max-w-lg max-h-[92dvh] overflow-y-auto bg-white dark:bg-gray-800 border border-ink-200 dark:border-gray-700 rounded-t-2xl sm:rounded-2xl shadow-2xl">

        <!-- Header -->
        <div class="sticky top-0 z-10 flex items-center justify-between gap-3 px-4 py-3 bg-gray-900 border-b border-gray-700">
          <div class="flex items-center gap-2 min-w-0">
            <span class="shrink-0 w-9 h-9 grid place-items-center rounded-lg bg-indigo-500/20 text-indigo-300">
              <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7h12m0 0l-3-3m3 3l-3 3M16 17H4m0 0l3 3m-3-3l3-3" />
              </svg>
            </span>
            <div class="min-w-0">
              <h3 class="text-sm font-bold text-white leading-tight">Pindah Karton (Salah PO / Salah Warna)</h3>
              <p class="text-[11px] text-gray-400 truncate">{{ po.po_number }} · {{ po.buyer }}</p>
            </div>
          </div>
          <button @click="$emit('close')" class="shrink-0 p-2 text-gray-400 hover:text-white" aria-label="Tutup">
            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <!-- Body -->
        <div class="p-4 space-y-4">
          <div class="rounded-xl border border-indigo-700/40 bg-indigo-950/30 px-3 py-2 text-[11px] text-indigo-200 leading-relaxed">
            Gunakan form ini untuk koreksi fisik karton: <b>salah grouping warna</b> (PO sama, warna beda) atau <b>salah masuk PO lain</b> (karton nyampur di rak PO lain).
            Fisik warna asal berkurang, fisik warna tujuan bertambah, dan keduanya tercatat di riwayat karton.
          </div>

          <!-- 1. Karton yang salah (asal) -->
          <section class="rounded-xl border border-gray-700 bg-gray-900/40 p-3 space-y-2">
            <p class="text-[10px] font-bold uppercase tracking-wider text-gray-400">1. Karton yang Salah (Asal)</p>

            <select
              v-model="fromColorId"
              class="w-full bg-gray-900 border border-gray-600 text-white text-sm rounded-lg p-3 min-h-[46px] focus:ring-1 focus:ring-indigo-500"
            >
              <option value="" disabled>-- Pilih warna asal --</option>
              <option v-for="c in fromColors" :key="'fc-' + c.id" :value="String(c.id)">
                COL {{ c.color_code }} · Fisik {{ c.carton_qty || 0 }} ktn · Rak {{ c.rack_location || 'BELUM SET' }}
              </option>
            </select>

            <p v-if="fromColors.length === 0" class="text-[11px] text-amber-300">
              Tidak ada warna dengan fisik karton di PO ini.
            </p>

            <div v-if="selectedFromColor" class="flex items-center justify-between gap-2 text-[11px] text-gray-400 font-mono">
              <span>Fisik tersedia: <b class="text-white">{{ maxQty }}</b> ktn</span>
              <span>Rak: <b class="text-white">{{ selectedFromColor.rack_location || 'BELUM SET' }}</b></span>
            </div>
          </section>

          <!-- 2. Tujuan -->
          <section class="rounded-xl border border-gray-700 bg-gray-900/40 p-3 space-y-2">
            <p class="text-[10px] font-bold uppercase tracking-wider text-gray-400">2. PO &amp; Warna yang Benar (Tujuan)</p>

            <select
              v-model="toPOId"
              class="w-full bg-gray-900 border border-gray-600 text-white text-sm rounded-lg p-3 min-h-[46px] focus:ring-1 focus:ring-indigo-500"
            >
              <option value="" disabled>-- Pilih PO tujuan (boleh PO ini juga) --</option>
              <option
                v-for="p in destinationPOs"
                :key="'tp-' + p.id"
                :value="String(p.id)"
                :class="{ 'font-bold text-indigo-300': po && String(p.id) === String(po.id) }"
              >
                {{ String(p.id) === String(po.id) ? '(PO ini) ' : '' }}{{ p.po_number }} · {{ p.buyer }}
              </option>
            </select>

            <select
              v-model="toColorId"
              :disabled="!toPOId"
              class="w-full bg-gray-900 border border-gray-600 text-white text-sm rounded-lg p-3 min-h-[46px] focus:ring-1 focus:ring-indigo-500 disabled:opacity-50"
            >
              <option value="" disabled>-- Pilih warna tujuan --</option>
              <option v-for="c in destinationColors" :key="'tc-' + c.id" :value="String(c.id)">
                COL {{ c.color_code }} · Target {{ c.total_qty || 0 }} ktn · Fisik {{ c.carton_qty || 0 }} ktn
              </option>
            </select>

            <p v-if="toPOId && destinationColors.length === 0" class="text-[11px] text-amber-300">
              PO tujuan belum punya breakdown warna.
            </p>
          </section>

          <!-- 3. Qty -->
          <section class="rounded-xl border border-gray-700 bg-gray-900/40 p-3 space-y-2">
            <p class="text-[10px] font-bold uppercase tracking-wider text-gray-400">3. Jumlah &amp; Catatan</p>

            <div class="flex items-end gap-2">
              <label class="flex-1 min-w-0">
                <span class="block text-[10px] text-gray-400 uppercase font-bold mb-1">Qty Pindah (ktn)</span>
                <input
                  v-model="quantity"
                  type="number"
                  min="1"
                  :max="maxQty || null"
                  inputmode="numeric"
                  placeholder="Contoh: 1"
                  class="w-full bg-gray-900 border border-gray-600 text-white rounded-lg p-3 text-base min-h-[46px] focus:ring-1 focus:ring-indigo-500"
                >
              </label>
              <button
                type="button"
                v-if="maxQty > 0"
                @click="quantity = maxQty"
                class="shrink-0 min-h-[46px] px-3 rounded-lg bg-gray-700 hover:bg-gray-600 text-white text-xs font-bold"
              >
                Semua
              </button>
            </div>

            <input
              v-model="notes"
              type="text"
              placeholder="Catatan (opsional): misal ketemu di rak F7 saat cek fisik"
              class="w-full bg-gray-900 border border-gray-600 text-white rounded-lg p-3 text-sm min-h-[44px] focus:ring-1 focus:ring-indigo-500"
            >

            <div v-if="selectedFromColor && selectedToColor && quantity" class="rounded-lg bg-gray-800 border border-gray-700 p-2 text-[11px] font-mono text-gray-300 leading-relaxed">
              <p class="text-green-400">
                - {{ po.po_number }} COL {{ selectedFromColor.color_code }}:
                {{ selectedFromColor.carton_qty }} → {{ Math.max(0, (Number(selectedFromColor.carton_qty) || 0) - (parseInt(quantity) || 0)) }} ktn
              </p>
              <p class="text-indigo-300 mt-1">
                + {{ selectedToPO ? selectedToPO.po_number : po.po_number }} COL {{ selectedToColor.color_code }}:
                {{ selectedToColor.carton_qty }} → {{ (Number(selectedToColor.carton_qty) || 0) + (parseInt(quantity) || 0) }} ktn
              </p>
            </div>
          </section>
        </div>

        <!-- Footer -->
        <div class="sticky bottom-0 grid grid-cols-2 gap-2 px-4 py-3 bg-gray-800/95 border-t border-gray-700">
          <button
            type="button"
            @click="$emit('close')"
            :disabled="isSubmitting"
            class="min-h-[46px] rounded-xl bg-gray-700 hover:bg-gray-600 text-white font-bold disabled:opacity-50"
          >
            Batal
          </button>
          <button
            type="button"
            @click="handleSubmit"
            :disabled="isSubmitting || !fromColorId || !toColorId || !quantity"
            class="min-h-[46px] rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold disabled:opacity-50"
          >
            {{ isSubmitting ? 'Memproses...' : 'Pindahkan' }}
          </button>
        </div>
      </div>
    </div>
  `,
};
