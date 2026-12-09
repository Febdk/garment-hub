import { recordCartonOut } from "../../api.js";

const { ref, watch, computed } = Vue;

export default {
  name: "CartonOutModal",
  props: {
    po: { type: Object, default: null },
    isOpen: { type: Boolean, default: false },
  },
  emits: ["close", "success"],
  setup(props, { emit }) {
    const selectedColorId = ref("");
    const quantity = ref("");
    const reason = ref("Kirim ke Finishing (PA3)");
    const notes = ref("");
    const isSubmitting = ref(false);

    // Hitung sisa stok HANYA UNTUK WARNA YANG DIPILIH
    const sisaDiRakWarna = computed(() => {
      if (!props.po || !selectedColorId.value) return 0;
      const warna = props.po.colors.find((c) => c.id === selectedColorId.value);
      return warna ? warna.carton_qty || 0 : 0;
    });

    watch(
      () => props.isOpen,
      (newVal) => {
        if (newVal) {
          quantity.value = "";
          reason.value = "Kirim ke Finishing (PA3)";
          notes.value = "";
          if (props.po && props.po.colors && props.po.colors.length === 1) {
            selectedColorId.value = props.po.colors[0].id;
          } else {
            selectedColorId.value = "";
          }
        }
      },
    );

    const handleSubmit = async () => {
      if (!selectedColorId.value) {
        alert("Pilih warna (Color) terlebih dahulu!");
        return;
      }

      const inputQty = parseInt(quantity.value);
      if (!inputQty || inputQty <= 0) {
        alert("Jumlah karton harus diisi dan lebih dari 0!");
        return;
      }

      if (inputQty > sisaDiRakWarna.value) {
        alert(
          `Gagal: Jumlah keluar (${inputQty}) melebihi fisik karton warna ini di rak (${sisaDiRakWarna.value})!`,
        );
        return;
      }

      isSubmitting.value = true;
      try {
        const payload = {
          po_id: props.po.id,
          color_id: selectedColorId.value, // Ngirim ID warna ke backend
          quantity: inputQty,
          reason: reason.value,
          notes: notes.value,
        };

        const res = await recordCartonOut(payload);
        if (res.ok) {
          const data = await res.json();
          emit("success", data.message || `${inputQty} karton keluar berhasil dicatat.`);
          emit("close");
        } else {
          const err = await res.json();
          alert("Gagal: " + (err.error || "Terjadi kesalahan saat menyimpan"));
        }
      } catch (e) {
        console.error("Error submit carton out:", e);
        alert("Terjadi kesalahan koneksi server.");
      } finally {
        isSubmitting.value = false;
      }
    };

    return {
      selectedColorId,
      quantity,
      reason,
      notes,
      isSubmitting,
      sisaDiRakWarna,
      handleSubmit,
    };
  },
  template: `
    <div v-if="isOpen && po" class="fixed inset-0 z-[60] flex items-center justify-center p-4">
      <div class="absolute inset-0 bg-black bg-opacity-70 backdrop-blur-sm" @click="$emit('close')"></div>
      
      <div class="modal-panel relative bg-white dark:bg-gray-800 rounded-2xl shadow-2xl w-full max-w-sm overflow-hidden border border-ink-200 dark:border-gray-700 animate-fade-in-up">
        
        <!-- Header -->
        <div class="bg-gray-900 border-b border-gray-700 p-4 flex justify-between items-center">
          <h3 class="text-lg font-bold text-white flex items-center">
            <span class="bg-red-500/20 text-red-400 p-1.5 rounded-lg mr-2">
              <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="3" d="M20 12H4"></path></svg>
            </span>
            Karton Keluar
          </h3>
          <button @click="$emit('close')" class="text-gray-400 hover:text-white p-1">
            <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path></svg>
          </button>
        </div>

        <!-- Body -->
        <div class="p-5 space-y-4">
          <div class="bg-amber-950/40 border border-amber-700/50 text-amber-200 text-xs rounded-xl px-3 py-2">
            Karton keluar hanya mencatat pengiriman dari <b>Gudang PA4 ke Finishing (PA3)</b>, bukan proses shipment.
          </div>

          <!-- Dropdown Pilih Warna -->
          <div>
            <label class="block text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">Pilih Warna (Style) *</label>
            <select 
              v-model="selectedColorId" 
              class="w-full bg-gray-900 border border-gray-600 text-white text-sm rounded-xl focus:ring-red-500 focus:border-red-500 block p-3 min-h-[48px]"
            >
              <option value="" disabled>-- Pilih Warna --</option>
              <option v-for="c in po.colors" :key="c.id" :value="c.id">
                COL: {{ c.color_code }} (Fisik: {{ c.carton_qty || 0 }} Ktn)
              </option>
            </select>
          </div>

          <div class="bg-gray-900/50 p-3 rounded-lg border border-gray-700 flex justify-between items-center">
            <div>
              <p class="text-gray-400 text-xs">PO Number</p>
              <p class="text-white font-bold text-sm">{{ po.po_number }}</p>
            </div>
            <div class="text-right">
              <p class="text-gray-400 text-xs">Sisa Fisik (Warna Ini)</p>
              <p class="text-yellow-400 font-bold text-lg">{{ sisaDiRakWarna }} <span class="text-xs font-normal">CTN</span></p>
            </div>
          </div>

          <div>
            <label class="block text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">Qty Keluar (Karton) *</label>
            <input 
              v-model="quantity" 
              type="number" 
              min="1"
              :max="sisaDiRakWarna"
              :disabled="!selectedColorId || sisaDiRakWarna === 0"
              class="w-full bg-gray-900 border border-gray-600 text-white text-lg rounded-xl focus:ring-red-500 focus:border-red-500 block p-3 min-h-[48px] disabled:opacity-50" 
              placeholder="Contoh: 2"
            >
          </div>

          <div>
            <label class="block text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">Tujuan / Alasan</label>
            <select 
              v-model="reason" 
              class="w-full bg-gray-900 border border-gray-600 text-white text-sm rounded-xl focus:ring-red-500 focus:border-red-500 block p-3 min-h-[48px]"
            >
              <option value="Kirim ke Finishing (PA3)">Kirim ke Finishing (PA3)</option>
              <option value="Inspeksi">Inspeksi (QIMA / Internal)</option>
              <option value="Bongkar">Bongkar / Cek Fisik</option>
              <option value="Pengambilan Sample">Pengambilan Sample</option>
              <option value="Lainnya">Lainnya</option>
            </select>
          </div>

          <div>
            <label class="block text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">Keterangan (Opsional)</label>
            <textarea 
              v-model="notes" 
              rows="2"
              class="w-full bg-gray-900 border border-gray-600 text-white text-sm rounded-xl focus:ring-red-500 focus:border-red-500 block p-3" 
            ></textarea>
          </div>
        </div>

        <!-- Footer -->
        <div class="p-4 border-t border-gray-700 grid grid-cols-2 gap-3 bg-gray-800/80">
          <button @click="$emit('close')" class="min-h-[48px] px-4 py-2 bg-gray-700 hover:bg-gray-600 text-white font-medium rounded-xl transition-colors">
            Batal
          </button>
          <button @click="handleSubmit" :disabled="isSubmitting || !selectedColorId || sisaDiRakWarna === 0" class="min-h-[48px] px-4 py-2 bg-red-600 hover:bg-red-500 text-white font-bold rounded-xl transition-colors flex items-center justify-center disabled:opacity-50">
            Simpan
          </button>
        </div>
      </div>
    </div>
  `,
};
