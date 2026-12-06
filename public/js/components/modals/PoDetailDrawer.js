import { getPoMovements, correctCartonMovement, voidCartonMovement } from "../../api.js";

const { ref, watch, computed } = Vue;

export default {
  name: "PoDetailDrawer",
  props: {
    po: {
      type: Object,
      default: null,
    },
    isOpen: {
      type: Boolean,
      default: false,
    },
    qtyVerifications: {
      type: Array,
      default: () => [],
    },
    isAdmin: {
      type: Boolean,
      default: false,
    },
  },
  emits: [
    "close",
    "open-carton-in",
    "open-carton-out",
    "open-placement",
    "confirm-shipment",
    "request-qty-verify",
    "acknowledge-qty",
    "transfer-carton",
    "movements-updated",
  ],
  setup(props, { emit }) {
    const movements = ref([]);
    const isLoading = ref(false);

    // State koreksi mutasi karton (Admin)
    const editingId = ref(null);
    const editQty = ref("");
    const editReason = ref("");
    const editNotes = ref("");
    const voidingId = ref(null);
    const voidReason = ref("");
    const isSaving = ref(false);

    const startEdit = (m) => {
      editingId.value = m.id;
      editQty.value = m.quantity;
      editReason.value = m.reason || "";
      editNotes.value = m.notes || "";
    };

    const cancelEdit = () => {
      editingId.value = null;
      editQty.value = "";
    };

    const saveEdit = async (m) => {
      const qty = parseInt(editQty.value, 10);
      if (!qty || qty <= 0) {
        alert("Qty harus lebih dari 0 karton.");
        return;
      }

      isSaving.value = true;
      try {
        const res = await correctCartonMovement(m.id, {
          quantity: qty,
          reason: editReason.value,
          notes: editNotes.value,
        });
        const data = await res.json();
        if (res.ok) {
          cancelEdit();
          await fetchMovements();
          emit("movements-updated");
        } else {
          alert("Gagal: " + (data.error || "Tidak dapat menyimpan koreksi."));
        }
      } catch (e) {
        console.error(e);
        alert("Terjadi kesalahan koneksi server.");
      } finally {
        isSaving.value = false;
      }
    };

    const startVoid = (m) => {
      voidingId.value = m.id;
      voidReason.value = "Salah input";
      editingId.value = null;
    };

    const cancelVoid = () => {
      voidingId.value = null;
      voidReason.value = "";
    };

    const voidMovement = async (m) => {
      const reason = (voidReason.value || "").trim();
      if (!reason) {
        alert("Alasan pembatalan wajib diisi.");
        return;
      }

      isSaving.value = true;
      try {
        const res = await voidCartonMovement(m.id, { reason });
        const data = await res.json();
        if (res.ok) {
          cancelVoid();
          await fetchMovements();
          emit("movements-updated");
        } else {
          alert("Gagal: " + (data.error || "Tidak dapat membatalkan catatan."));
        }
      } catch (e) {
        console.error(e);
        alert("Terjadi kesalahan koneksi server.");
      } finally {
        isSaving.value = false;
      }
    };

    const fetchMovements = async () => {
      if (!props.po || !props.po.id) return;

      isLoading.value = true;
      try {
        const res = await getPoMovements(props.po.id);
        if (res.ok) {
          movements.value = await res.json();
        }
      } catch (e) {
        console.error("Gagal mengambil riwayat karton:", e);
      } finally {
        isLoading.value = false;
      }
    };

    watch(
      () => props.isOpen,
      (newVal) => {
        if (newVal) {
          fetchMovements();
        } else {
          movements.value = [];
        }
      },
    );

    const closeDrawer = () => {
      emit("close");
    };

    const formatDate = (val) => {
      if (!val) return "-";
      return new Date(val).toLocaleString("id-ID", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
    };

    const poVerifications = computed(() => {
      if (!props.po || !props.qtyVerifications) return [];
      return props.qtyVerifications.filter((v) => v.po_id === props.po.id);
    });

    const updatedAlerts = computed(() =>
      poVerifications.value.filter((v) => v.status === "updated_by_admin"),
    );

    const pendingRequests = computed(() =>
      poVerifications.value.filter((v) => v.status === "pending_admin"),
    );

    const totalCartonInPA4 = computed(() => {
      if (!props.po) return 0;
      if (props.po.colors && props.po.colors.length > 0) {
        return props.po.colors.reduce(
          (sum, c) => sum + (Number(c.carton_qty) || 0),
          0,
        );
      }
      return Math.max(
        0,
        (Number(props.po.qty_in) || 0) - (Number(props.po.qty_out) || 0),
      );
    });

    return {
      movements,
      isLoading,
      closeDrawer,
      formatDate,
      updatedAlerts,
      pendingRequests,
      totalCartonInPA4,
      editingId,
      editQty,
      editReason,
      editNotes,
      voidingId,
      voidReason,
      isSaving,
      startEdit,
      cancelEdit,
      startVoid,
      cancelVoid,
      saveEdit,
      voidMovement,
    };
  },
  template: `
    <div v-if="isOpen && po" class="fixed inset-0 z-50 flex justify-end">
      <!-- Backdrop -->
      <div 
        class="absolute inset-0 bg-black bg-opacity-60 transition-opacity" 
        @click="closeDrawer"
      ></div>

      <!-- Panel Drawer -->
      <div class="modal-panel relative w-full md:w-[420px] bg-white dark:bg-gray-900 h-full overflow-y-auto shadow-2xl flex flex-col border-l border-ink-200 dark:border-gray-700 animate-slide-in-right pb-10">
        
        <!-- Header -->
        <div class="sticky top-0 z-20 flex items-center justify-between p-4 border-b border-gray-700 bg-gray-900">
          <h2 class="text-lg font-bold text-white tracking-wider uppercase truncate pr-4">
            <span class="text-yellow-400">PO:</span> {{ po.po_number }}
          </h2>
          <button @click="closeDrawer" class="text-gray-400 hover:text-white p-2 bg-gray-800 rounded-lg">
            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path></svg>
          </button>
        </div>

        <!-- Content Area -->
        <div class="p-4 flex-1 space-y-6">
          
          <!-- 1. Ringkasan PO -->
          <div class="bg-gray-800 p-4 rounded-xl border border-gray-700">
            <div class="flex justify-between items-start mb-2">
                <h3 class="text-xs font-bold text-gray-400 uppercase tracking-wider">Ringkasan</h3>
                <span class="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-gray-700 text-yellow-400 border border-yellow-500/30">
                  {{ po.status }}
                </span>
            </div>
            <div class="space-y-1.5 text-sm text-gray-200">
              <p><span class="text-gray-400 inline-block w-20">Style</span> : <span class="font-medium">{{ po.style_code }}</span></p>
              <p><span class="text-gray-400 inline-block w-20">Buyer</span> : <span class="font-medium">{{ po.buyer }}</span></p>
              <p class="flex items-start">
                <span class="text-gray-400 inline-block w-20 shrink-0">Shipment</span> : 
                <span class="ml-1">
                    <!-- Jika ada tanggal revisi dadakan -->
                    <template v-if="po.revised_ex_fty_date">
                    <span class="text-gray-500 line-through text-xs mr-2">
                        {{ formatDate(po.ex_fty_date).split(',')[0] }}
                    </span>
                    <span class="font-bold text-red-400 bg-red-950/60 border border-red-800/60 px-2 py-0.5 rounded text-xs inline-flex items-center gap-1">
                        <svg class="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                        </svg>
                        <span>{{ formatDate(po.revised_ex_fty_date).split(',')[0] }}</span>
                        <span class="text-[9px] bg-red-500 text-white px-1 rounded font-mono">REVISI</span>
                    </span>
                    </template>

                    <!-- Jika tanggal normal -->
                    <template v-else>
                    <span class="font-medium text-red-400">
                        {{ formatDate(po.ex_fty_date).split(',')[0] }}
                    </span>
                    </template>
                </span>
                </p>
              <p v-if="po.shipped_at" class="text-xs text-emerald-400 pt-1 flex items-center gap-1.5">
                <svg class="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.2" d="M5 13l4 4L19 7" />
                </svg>
                <span>Shipped: <b>{{ formatDate(po.shipped_at) }}</b></span>
                <span v-if="po.shipped_by" class="text-gray-400">({{ po.shipped_by }})</span>
              </p>
            </div>
          </div>

          <!-- Notifikasi Qty Diperbarui oleh Admin (Menunggu Konfirmasi Helper) -->
          <div
            v-for="alert in updatedAlerts"
            :key="'drawer-upd-' + alert.id"
            class="bg-emerald-950/50 p-4 rounded-xl border border-emerald-500/40 space-y-2"
          >
            <div class="flex items-center justify-between gap-2">
              <h3 class="text-xs font-bold text-emerald-300 uppercase tracking-wider">
                Qty Target Diperbarui
              </h3>
              <span class="text-[10px] font-mono font-bold text-emerald-300 bg-emerald-900/60 px-2 py-0.5 rounded">
                {{ alert.color_code ? 'Col ' + alert.color_code + ': ' : '' }}{{ alert.target_qty_before }} → {{ alert.target_qty_after ?? alert.target_qty_before }} Ktn
              </span>
            </div>
            <p class="text-xs text-gray-300">
              {{ alert.resolution_note || 'Admin telah memperbarui target qty final untuk PO ini.' }}
            </p>
            <button
              type="button"
              @click="$emit('acknowledge-qty', alert)"
              class="w-full min-h-[42px] bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl text-xs transition flex items-center justify-center gap-1.5"
            >
              <svg class="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.2" d="M5 13l4 4L19 7" />
              </svg>
              <span>Konfirmasi Sudah Dicek</span>
            </button>
          </div>

          <!-- Status Menunggu Verifikasi Admin -->
          <div
            v-if="pendingRequests.length > 0"
            class="bg-amber-950/40 p-3 rounded-xl border border-amber-500/40 text-xs text-amber-200 flex items-center justify-between gap-2"
          >
            <span>Menunggu verifikasi qty oleh Admin ({{ pendingRequests.length }})</span>
            <span class="text-[10px] font-mono bg-amber-900/60 px-2 py-0.5 rounded text-amber-300">Pending Admin</span>
          </div>

          <!-- Konfirmasi Done Shipment oleh Helper (Hanya muncul saat status Ready to Ship) -->
          <div v-if="po.status === 'Ready to Ship'" class="bg-emerald-950/50 p-4 rounded-xl border border-emerald-500/40 space-y-2.5">
            <div class="flex items-center justify-between gap-2">
              <h3 class="text-xs font-bold text-emerald-300 uppercase tracking-wider">Siap Shipment</h3>
              <span class="text-[10px] font-mono text-emerald-400 bg-emerald-900/60 px-2 py-0.5 rounded">Ready to Ship</span>
            </div>
            <p class="text-xs text-gray-300 leading-relaxed">
              Admin telah menandai PO ini <b>Ready to Ship</b>. Konfirmasi jika muatan sudah selesai dikirim hari ini agar masuk ke data <b>Shipped</b>.
            </p>
            <button
              type="button"
              @click="$emit('confirm-shipment', po)"
              class="w-full min-h-[46px] bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl text-sm transition-all flex items-center justify-center gap-2 shadow-lg shadow-emerald-900/30"
            >
              <svg class="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <span>Konfirmasi Done Shipment</span>
            </button>
          </div>

          <!-- 2. Global Karton (Gudang PA4 & Keluar ke Finishing PA3) -->
          <div class="bg-gray-800 p-4 rounded-xl border border-gray-700">
            <div class="flex items-center justify-between mb-3">
              <h3 class="text-xs font-bold text-gray-400 uppercase tracking-wider">Global Karton (Gudang PA4)</h3>
              <span class="text-[10px] text-gray-400 font-mono">Keluar = ke PA3</span>
            </div>
            <div class="grid grid-cols-2 gap-3 text-center">
              <div class="bg-gray-900/50 p-3 rounded-lg border border-gray-700/50">
                <p class="text-[10px] text-gray-400 uppercase mb-1">Masuk (PA4)</p>
                <p class="text-2xl font-bold text-green-400">{{ totalCartonInPA4 }}</p>
              </div>
              <div class="bg-gray-900/50 p-3 rounded-lg border border-gray-700/50">
                <p class="text-[10px] text-gray-400 uppercase mb-1">Keluar (ke PA3)</p>
                <p class="text-2xl font-bold text-red-400">{{ po.qty_out || 0 }}</p>
              </div>
            </div>
            
            <!-- Tombol Aksi Cepat Tracking -->
            <div class="grid grid-cols-2 gap-3 mt-4">
              <button @click="$emit('open-carton-in', po)" class="min-h-[44px] bg-green-600/20 hover:bg-green-600 border border-green-600/50 text-green-400 hover:text-white font-bold rounded-xl text-sm transition-all flex items-center justify-center">
                + Karton Masuk
              </button>
              <button @click="$emit('open-carton-out', po)" class="min-h-[44px] bg-red-600/20 hover:bg-red-600 border border-red-600/50 text-red-400 hover:text-white font-bold rounded-xl text-sm transition-all flex items-center justify-center">
                - Keluar ke PA3
              </button>
            </div>

            <!-- Koreksi: pindahkan karton yang salah masuk PO (Admin) -->
            <button
              v-if="isAdmin"
              type="button"
              @click="$emit('transfer-carton', po)"
              class="w-full mt-2.5 min-h-[44px] bg-indigo-600/20 hover:bg-indigo-600 border border-indigo-500/50 text-indigo-300 hover:text-white font-bold rounded-xl text-sm transition-all flex items-center justify-center gap-2"
            >
              <svg class="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7h12m0 0l-3-3m3 3l-3 3M16 17H4m0 0l3 3m-3-3l3-3" />
              </svg>
              <span>Pindah Karton Salah PO</span>
            </button>
            <p v-if="isAdmin" class="text-[10px] text-gray-500 mt-1.5 leading-snug">
              Untuk karton yang salah masuk PO ini — dipindah ke PO/warna yang benar tanpa mengubah data manual.
            </p>
          </div>

          <!-- 3. Breakdown Warna & Setting Rak -->
          <div>
            <h3 class="text-xs font-bold text-gray-400 mb-3 uppercase tracking-wider flex items-center">
              Detail Warna &amp; Rak
            </h3>
            <div class="space-y-3">
              <div
                v-for="color in po.colors"
                :key="color.id"
                class="p-3 rounded-lg border transition"
                :class="(Number(color.carton_qty) || 0) > (Number(color.total_qty) || 0)
                  ? 'bg-red-950/35 border-red-500/80'
                  : 'bg-gray-800 border-gray-700'"
              >
                <div class="flex items-center justify-between text-xs mb-2 gap-2">
                  <div class="flex items-center gap-1.5 flex-wrap">
                    <span
                      class="font-mono font-bold px-2 py-0.5 rounded border"
                      :class="(Number(color.carton_qty) || 0) > (Number(color.total_qty) || 0)
                        ? 'text-red-300 bg-red-900/60 border-red-600'
                        : 'text-indigo-400 bg-indigo-900/50 border-indigo-700'"
                    >
                      COL: {{ color.color_code }}
                    </span>
                    <span
                      v-if="(Number(color.carton_qty) || 0) > (Number(color.total_qty) || 0)"
                      class="font-mono font-bold text-[10px] px-1.5 py-0.5 rounded bg-red-600 text-white"
                    >
                      OVER +{{ (Number(color.carton_qty) || 0) - (Number(color.total_qty) || 0) }}
                    </span>
                  </div>
                  <span class="text-[11px] font-mono text-gray-400 shrink-0">Target: <b class="text-white">{{ color.total_qty }}</b> Ktn</span>
                </div>

                <div class="w-full bg-gray-700 h-1.5 rounded-full overflow-hidden mb-2">
                  <div
                    class="h-full rounded-full transition-all duration-500"
                    :class="(Number(color.carton_qty) || 0) > (Number(color.total_qty) || 0)
                      ? 'bg-red-500'
                      : (color.carton_qty >= color.total_qty ? 'bg-green-500' : 'bg-yellow-500')"
                    :style="{ width: Math.min(100, Math.round(((color.carton_qty || 0) / (color.total_qty || 1)) * 100)) + '%' }"
                  ></div>
                </div>

                <div class="flex justify-between items-end">
                  <div class="text-[11px] text-gray-400 font-mono space-y-0.5">
                    <p>Rak: <b class="text-white font-bold">{{ color.rack_location || 'BELUM SET' }}</b></p>
                    <p>
                      Fisik:
                      <b
                        class="font-bold"
                        :class="(Number(color.carton_qty) || 0) > (Number(color.total_qty) || 0) ? 'text-red-400' : 'text-white'"
                      >
                        {{ color.carton_qty || 0 }} Ktn
                      </b>
                    </p>
                  </div>
                  <div class="flex items-center gap-2">
                    <button
                      type="button"
                      @click="$emit('request-qty-verify', { po, color_id: color.id, note: 'Mohon cek kesesuaian target qty Col ' + color.color_code })"
                      class="bg-amber-500/15 hover:bg-amber-500 border border-amber-500/40 text-amber-400 hover:text-gray-900 px-2.5 py-1.5 rounded-lg text-[11px] font-mono font-bold transition"
                      title="Minta Admin memverifikasi qty target warna ini"
                    >
                      Cek Qty
                    </button>
                    <button
                      type="button"
                      @click="$emit('open-placement', po, color)"
                      class="bg-yellow-500/20 hover:bg-yellow-500 border border-yellow-500/50 text-yellow-500 hover:text-gray-900 px-3 py-1.5 rounded-lg text-xs font-mono font-bold transition flex items-center gap-1"
                    >
                      Set Rak
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <!-- 4. Riwayat Timeline -->
          <div>
            <h3 class="text-xs font-bold text-gray-400 mb-4 uppercase tracking-wider">
              Riwayat Aktivitas
            </h3>
            
            <div v-if="isLoading" class="text-gray-400 text-sm text-center py-4">Memuat data...</div>
            <div v-else-if="movements.length === 0" class="bg-gray-800/50 rounded-lg border border-dashed border-gray-700 p-4 text-center">
              <p class="text-gray-500 text-sm italic">Belum ada aktivitas.</p>
            </div>
            
            <div v-else class="space-y-2.5">
              <div
                v-for="m in movements"
                :key="m.id"
                class="p-3 rounded-lg border text-xs transition"
                :class="m.voided_at
                  ? 'bg-gray-900/60 border-gray-700/70 opacity-70'
                  : 'bg-gray-800 border-gray-700'"
              >
                <!-- Baris ringkas mutasi -->
                <div class="flex items-start justify-between gap-2">
                  <div class="flex items-center gap-2 min-w-0">
                    <span
                      class="flex items-center justify-center w-6 h-6 rounded-full border shrink-0"
                      :class="m.voided_at
                        ? 'bg-gray-700/40 text-gray-500 border-gray-600'
                        : (m.type === 'IN'
                            ? 'bg-green-500/20 text-green-400 border-green-500/30'
                            : 'bg-red-500/20 text-red-400 border-red-500/30')"
                    >
                      <svg v-if="m.type === 'IN'" class="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="3" d="M19 14l-7 7m0 0l-7-7m7 7V3"></path></svg>
                      <svg v-else class="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="3" d="M5 10l7-7m0 0l7 7m-7-7v18"></path></svg>
                    </span>
                    <div class="min-w-0">
                      <p class="font-bold" :class="m.voided_at ? 'text-gray-400 line-through' : (m.type === 'IN' ? 'text-green-400' : 'text-red-400')">
                        {{ m.type === 'IN' ? '+' : '-' }}{{ m.quantity }} CTN
                        <span v-if="m.color_code" class="ml-1 text-[10px] px-1.5 py-0.5 rounded bg-indigo-900/50 border border-indigo-700 text-indigo-300 font-mono not-italic">COL {{ m.color_code }}</span>
                      </p>
                      <p class="text-[10px] text-gray-500 mt-0.5">{{ formatDate(m.recorded_at) }}<span v-if="m.recorded_by_name"> • {{ m.recorded_by_name }}</span></p>
                    </div>
                  </div>
                  <span v-if="m.voided_at" class="shrink-0 text-[9px] font-bold px-1.5 py-0.5 rounded bg-gray-700 text-gray-300 uppercase">Dibatalkan</span>
                </div>

                <p v-if="!m.voided_at || editingId === m.id" class="text-gray-300 font-medium mt-2">{{ m.reason }}</p>
                <p v-if="m.notes" class="text-gray-500 italic mt-1">"{{ m.notes }}"</p>
                <p v-if="m.voided_at" class="text-[10px] text-amber-400/90 mt-1">Alasan batal: {{ m.void_reason || '-' }}<span v-if="m.voided_by"> • {{ m.voided_by }}</span></p>

                <!-- Form koreksi (Admin) -->
                <div v-if="editingId === m.id" class="mt-2.5 p-2.5 rounded-lg bg-gray-900/70 border border-amber-600/40 space-y-2">
                  <div class="grid grid-cols-3 gap-2 items-end">
                    <label class="col-span-1">
                      <span class="block text-[10px] text-gray-400 uppercase font-bold mb-1">Qty Benar</span>
                      <input v-model="editQty" type="number" min="1" inputmode="numeric" class="w-full bg-gray-800 border border-gray-600 text-white rounded-lg p-2 text-sm min-h-[40px] focus:ring-1 focus:ring-amber-500">
                    </label>
                    <label class="col-span-2">
                      <span class="block text-[10px] text-gray-400 uppercase font-bold mb-1">Keterangan</span>
                      <input v-model="editNotes" type="text" placeholder="Contoh: salah input, seharusnya 4" class="w-full bg-gray-800 border border-gray-600 text-white rounded-lg p-2 text-sm min-h-[40px] focus:ring-1 focus:ring-amber-500">
                    </label>
                  </div>
                  <p class="text-[10px] text-amber-300/90">Selisih akan otomatis menyesuaikan stok fisik & akumulasi PO.</p>
                  <div class="grid grid-cols-2 gap-2">
                    <button type="button" @click="cancelEdit" :disabled="isSaving" class="min-h-[40px] rounded-lg bg-gray-700 hover:bg-gray-600 text-white font-bold disabled:opacity-50">Batal</button>
                    <button type="button" @click="saveEdit(m)" :disabled="isSaving" class="min-h-[40px] rounded-lg bg-amber-500 hover:bg-amber-400 text-gray-900 font-bold disabled:opacity-50">Simpan</button>
                  </div>
                </div>

                <!-- Form pembatalan (Admin) -->
                <div v-if="voidingId === m.id" class="mt-2.5 p-2.5 rounded-lg bg-gray-900/70 border border-red-600/40 space-y-2">
                  <label class="block">
                    <span class="block text-[10px] text-gray-400 uppercase font-bold mb-1">Alasan Pembatalan (wajib)</span>
                    <input v-model="voidReason" type="text" placeholder="Contoh: helper salah input 40, seharusnya 4" class="w-full bg-gray-800 border border-gray-600 text-white rounded-lg p-2 text-sm min-h-[40px] focus:ring-1 focus:ring-red-500">
                  </label>
                  <p class="text-[10px] text-red-300/90">Stok fisik & akumulasi PO akan dikembalikan, catatan tetap tersimpan di riwayat.</p>
                  <div class="grid grid-cols-2 gap-2">
                    <button type="button" @click="cancelVoid" :disabled="isSaving" class="min-h-[40px] rounded-lg bg-gray-700 hover:bg-gray-600 text-white font-bold disabled:opacity-50">Batal</button>
                    <button type="button" @click="voidMovement(m)" :disabled="isSaving || !(voidReason || '').trim()" class="min-h-[40px] rounded-lg bg-red-600 hover:bg-red-500 text-white font-bold disabled:opacity-50">Ya, Batalkan</button>
                  </div>
                </div>

                <!-- Aksi Admin -->
                <div v-else-if="isAdmin && !m.voided_at" class="flex gap-2 mt-2.5">
                  <button type="button" @click="startEdit(m)" :disabled="isSaving" class="flex-1 min-h-[38px] rounded-lg bg-amber-500/10 hover:bg-amber-500/25 border border-amber-500/40 text-amber-400 font-bold text-[11px] disabled:opacity-50">Koreksi Qty</button>
                  <button type="button" @click="startVoid(m)" :disabled="isSaving" class="flex-1 min-h-[38px] rounded-lg bg-red-500/10 hover:bg-red-500/25 border border-red-500/40 text-red-400 font-bold text-[11px] disabled:opacity-50">Batalkan Input</button>
                </div>
              </div>
            </div>
          </div>
          
        </div>
      </div>
    </div>
  `,
};
