import { recordCartonIn } from "../../api.js";

const { ref, watch, computed } = Vue;

export default {
  name: "CartonInModal",
  props: {
    po: { type: Object, default: null },
    isOpen: { type: Boolean, default: false },
  },
  emits: ["close", "success", "request-qty-verify"],
  setup(props, { emit }) {
    const selectedColorId = ref("");
    const quantity = ref("");
    const notes = ref("");
    const verifyNote = ref("");
    const showVerifyForm = ref(false);
    const showOverTargetConfirm = ref(false);
    const isSubmitting = ref(false);

    const selectedColor = computed(() => {
      if (!props.po || !props.po.colors || !selectedColorId.value) return null;
      return (
        props.po.colors.find((c) => c.id === selectedColorId.value) || null
      );
    });

    const targetQty = computed(() =>
      selectedColor.value ? Number(selectedColor.value.total_qty) || 0 : 0,
    );
    const currentFisik = computed(() =>
      selectedColor.value ? Number(selectedColor.value.carton_qty) || 0 : 0,
    );
    const inputQtyNum = computed(() => {
      const n = parseInt(quantity.value, 10);
      return isNaN(n) || n < 0 ? 0 : n;
    });
    const projectedFisik = computed(
      () => currentFisik.value + inputQtyNum.value,
    );
    const isProjectedOver = computed(
      () =>
        Boolean(selectedColor.value) &&
        inputQtyNum.value > 0 &&
        projectedFisik.value > targetQty.value,
    );
    const overAmount = computed(() =>
      Math.max(0, projectedFisik.value - targetQty.value),
    );

    // Reset form setiap kali modal dibuka
    watch(
      () => props.isOpen,
      (newVal) => {
        if (newVal) {
          quantity.value = "";
          notes.value = "";
          verifyNote.value = "";
          showVerifyForm.value = false;
          showOverTargetConfirm.value = false;
          // Auto-select jika warnanya cuma 1
          if (props.po && props.po.colors && props.po.colors.length === 1) {
            selectedColorId.value = props.po.colors[0].id;
          } else {
            selectedColorId.value = "";
          }
        }
      },
    );

    const triggerQtyVerify = () => {
      emit("request-qty-verify", {
        po: props.po,
        color_id: selectedColorId.value || null,
        note:
          verifyNote.value.trim() ||
          "Karton FG awal masuk — mohon verifikasi apakah qty target masih estimasi atau sudah final.",
      });
      showVerifyForm.value = false;
      verifyNote.value = "";
    };

    const executeSubmit = async (sendRevisionAlert = false) => {
      isSubmitting.value = true;
      try {
        const qtyVal = parseInt(quantity.value, 10);
        const payload = {
          po_id: props.po.id,
          color_id: selectedColorId.value,
          quantity: qtyVal,
          notes: notes.value,
        };

        const res = await recordCartonIn(payload);
        if (res.ok) {
          const data = await res.json();
          if (sendRevisionAlert) {            emit("request-qty-verify", {
              po: props.po,
              color_id: selectedColorId.value,
              note: `Karton masuk melebihi target (Fisik ${projectedFisik.value} Ktn > Target ${targetQty.value} Ktn, Over +${overAmount.value} Ktn). Perlu revisi qty target.`,
              silent: true,
            });
          }
          showOverTargetConfirm.value = false;
          emit("success", data.message || `${qtyVal} karton masuk berhasil dicatat.`);
          emit("close");
        } else {
          const err = await res.json();
          alert("Gagal: " + (err.error || "Terjadi kesalahan saat menyimpan"));
        }
      } catch (e) {
        console.error("Error submit carton in:", e);
        alert("Terjadi kesalahan koneksi server.");
      } finally {
        isSubmitting.value = false;
      }
    };

    const handleSubmit = () => {
      if (!selectedColorId.value) {
        alert("Pilih warna (Color) terlebih dahulu!");
        return;
      }
      if (!quantity.value || parseInt(quantity.value, 10) <= 0) {
        alert("Jumlah karton harus diisi dan lebih dari 0!");
        return;
      }

      if (projectedFisik.value > targetQty.value) {
        showOverTargetConfirm.value = true;
        return;
      }

      executeSubmit(false);
    };

    return {
      selectedColorId,
      quantity,
      notes,
      verifyNote,
      showVerifyForm,
      showOverTargetConfirm,
      isSubmitting,
      selectedColor,
      targetQty,
      currentFisik,
      projectedFisik,
      isProjectedOver,
      overAmount,
      handleSubmit,
      executeSubmit,
      triggerQtyVerify,
    };
  },
  template: `
    <div v-if="isOpen && po" class="fixed inset-0 z-[60] flex items-center justify-center p-4">
      <div class="absolute inset-0 bg-black bg-opacity-70 backdrop-blur-sm" @click="$emit('close')"></div>
      
      <div class="modal-panel relative bg-white dark:bg-gray-800 rounded-2xl shadow-2xl w-full max-w-sm overflow-hidden border border-ink-200 dark:border-gray-700 animate-fade-in-up">
        
        <!-- Header -->
        <div class="bg-gray-900 border-b border-gray-700 p-4 flex justify-between items-center">
          <h3 class="text-lg font-bold text-white flex items-center">
            <span class="bg-green-500/20 text-green-400 p-1.5 rounded-lg mr-2">
              <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="3" d="M12 4v16m8-8H4"></path></svg>
            </span>
            Karton Masuk
          </h3>
          <button @click="$emit('close')" class="text-gray-400 hover:text-white p-1">
            <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path></svg>
          </button>
        </div>

        <!-- Body -->
        <div class="p-5 space-y-4">
          <div class="bg-gray-900/50 p-3 rounded-lg border border-gray-700 text-sm flex justify-between">
            <div>
              <p class="text-gray-400">PO Number</p>
              <p class="text-white font-bold">{{ po.po_number }}</p>
            </div>
            <div class="text-right">
              <p class="text-gray-400">Style</p>
              <p class="text-white">{{ po.style_code }}</p>
            </div>
          </div>

          <!-- Dropdown Pilih Warna -->
          <div>
            <label class="block text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">Pilih Warna (Style) *</label>
            <select 
              v-model="selectedColorId" 
              class="w-full bg-gray-900 border border-gray-600 text-white text-sm rounded-xl focus:ring-green-500 focus:border-green-500 block p-3 min-h-[48px]"
            >
              <option value="" disabled>-- Pilih Warna --</option>
              <option v-for="c in po.colors" :key="c.id" :value="c.id">
                COL: {{ c.color_code }} (Fisik: {{ c.carton_qty || 0 }} / Target: {{ c.total_qty }} Ktn)
              </option>
            </select>
          </div>

          <div
            v-if="selectedColor"
            class="p-3 rounded-xl border text-xs flex items-center justify-between gap-2"
            :class="isProjectedOver || currentFisik > targetQty ? 'bg-red-950/40 border-red-500/60 text-red-200' : 'bg-gray-900/50 border-gray-700 text-gray-300'"
          >
            <div>
              <span>Fisik: <b>{{ currentFisik }}</b> / Target: <b>{{ targetQty }}</b> Ktn</span>
              <span v-if="isProjectedOver" class="block text-[11px] font-bold text-red-400 mt-0.5">
                Setelah input: {{ projectedFisik }} Ktn (OVER +{{ overAmount }} Ktn)
              </span>
            </div>
            <span
              v-if="isProjectedOver || currentFisik > targetQty"
              class="px-2 py-0.5 rounded bg-red-600 text-white font-mono font-bold text-[10px] shrink-0"
            >
              OVER
            </span>
          </div>

          <div>
            <label class="block text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">Qty Masuk (Karton) *</label>
            <input 
              v-model="quantity" 
              type="number" 
              min="1"
              class="w-full bg-gray-900 border border-gray-600 text-white text-lg rounded-xl focus:ring-green-500 focus:border-green-500 block p-3 min-h-[48px]" 
              placeholder="Contoh: 50"
            >
          </div>

          <div>
            <label class="block text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">Catatan Tambahan (Opsional)</label>
            <textarea 
              v-model="notes" 
              rows="2"
              class="w-full bg-gray-900 border border-gray-600 text-white text-sm rounded-xl focus:ring-green-500 focus:border-green-500 block p-3" 
              placeholder="Misal: Kondisi karton mulus..."
            ></textarea>
          </div>

          <!-- Opsi Minta Verifikasi Qty Target ke Admin (untuk FG awal / selisih target) -->
          <div class="rounded-xl border border-amber-500/30 bg-amber-950/30 p-3 space-y-2">
            <div class="flex items-center justify-between gap-2">
              <span class="text-[11px] font-semibold text-amber-200">Target qty masih estimasi / ragu?</span>
              <button
                type="button"
                @click="showVerifyForm = !showVerifyForm"
                class="text-[11px] font-bold text-amber-400 hover:text-amber-300 underline"
              >
                {{ showVerifyForm ? 'Tutup' : 'Minta Verifikasi Qty' }}
              </button>
            </div>
            <div v-if="showVerifyForm" class="space-y-2 pt-1">
              <input
                v-model="verifyNote"
                type="text"
                class="w-full bg-gray-900 border border-amber-700/60 text-white text-xs rounded-lg p-2.5"
                placeholder="Catatan untuk Admin (opsional, cth: FG awal masuk)"
              />
              <button
                type="button"
                @click="triggerQtyVerify"
                class="w-full min-h-[40px] bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold rounded-lg transition"
              >
                Kirim Warning Verifikasi ke Admin
              </button>
            </div>
          </div>
        </div>

        <!-- Footer -->
        <div class="p-4 border-t border-gray-700 grid grid-cols-2 gap-3 bg-gray-800/80">
          <button @click="$emit('close')" class="min-h-[48px] px-4 py-2 bg-gray-700 hover:bg-gray-600 text-white font-medium rounded-xl transition-colors">
            Batal
          </button>
          <button @click="handleSubmit" :disabled="isSubmitting || !selectedColorId" class="min-h-[48px] px-4 py-2 bg-green-600 hover:bg-green-500 text-white font-bold rounded-xl transition-colors flex items-center justify-center disabled:opacity-50">
            Simpan
          </button>
        </div>

        <!-- Pop-up Konfirmasi Over-Target -->
        <div
          v-if="showOverTargetConfirm"
          class="absolute inset-0 z-20 bg-gray-950/90 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div class="modal-panel w-full bg-white dark:bg-gray-900 border border-red-500/70 rounded-2xl p-4 space-y-3 shadow-2xl">
            <div class="flex items-start gap-2.5">
              <span class="w-9 h-9 rounded-xl bg-red-500/20 text-red-400 flex items-center justify-center shrink-0">
                <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                </svg>
              </span>
              <div>
                <h4 class="text-sm font-bold text-white">Qty Melebihi Target Karton!</h4>
                <p class="text-[11px] text-red-300 font-mono mt-0.5">
                  PO {{ po.po_number }} · Col {{ selectedColor?.color_code }}
                </p>
              </div>
            </div>

            <div class="grid grid-cols-3 gap-2 text-center bg-gray-800/80 p-2.5 rounded-xl border border-gray-700 text-xs font-mono">
              <div>
                <p class="text-[10px] text-gray-400">Target</p>
                <p class="font-bold text-white">{{ targetQty }}</p>
              </div>
              <div>
                <p class="text-[10px] text-gray-400">Total Jadi</p>
                <p class="font-bold text-red-400">{{ projectedFisik }}</p>
              </div>
              <div>
                <p class="text-[10px] text-gray-400">Selisih</p>
                <p class="font-bold text-red-400">+{{ overAmount }}</p>
              </div>
            </div>

            <p class="text-xs text-gray-300 leading-relaxed">
              Qty melebihi target estimasi sehingga PO/warna ini <b>perlu direvisi</b>. Jika dilanjutkan, karton tetap tersimpan, posisi warna ditandai <b class="text-red-400">merah</b>, dan peringatan revisi dikirim ke Admin.
            </p>

            <div class="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                @click="showOverTargetConfirm = false"
                :disabled="isSubmitting"
                class="min-h-[44px] px-3 py-2 bg-gray-700 hover:bg-gray-600 text-white text-xs font-bold rounded-xl transition"
              >
                Batal
              </button>
              <button
                type="button"
                @click="executeSubmit(true)"
                :disabled="isSubmitting"
                class="min-h-[44px] px-3 py-2 bg-red-600 hover:bg-red-500 text-white text-xs font-bold rounded-xl transition disabled:opacity-50"
              >
                {{ isSubmitting ? 'Menyimpan...' : 'Tetap Simpan & Tandai' }}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  `,
};
