import {
  formatDateTime,
  getBuyerBadgeClass,
  getStatusBadge,
} from "../utils.js";
import { STATUS_OPTIONS } from "../constants.js";
import { bulkUpdatePoStatus, bulkDeletePOs } from "../api.js";

export default {
  name: "PoTable",
  props: {
    pos: { type: Array, required: true },
    activeSubTab: { type: String, default: "active" },
    qtyVerifications: { type: Array, default: () => [] },
  },
  emits: [
    "edit",
    "delete",
    "status-change",
    "open-inspection",
    "export-excel",
    "print-pdf",
    "open-drawer", // Event untuk membuka Drawer V6
    "bulk-success",
  ],
  setup(props, { emit }) {
    const { ref, computed, watch } = Vue;

    // Helper untuk format tanggal ringkas (YYYY-MM-DD)
    const formatDateOnly = (val) => {
      if (!val) return "-";
      return val.split("T")[0];
    };

    // ── Pagination (client-side) ──
    const PAGE_KEY = "gh_admin_page_size";
    let saved = 10;
    try {
      const v = localStorage.getItem(PAGE_KEY);
      if (v === "all") saved = 0;
      else if ([5, 10, 25, 50].includes(Number(v))) saved = Number(v);
    } catch (e) {}
    const pageSize = ref(saved);
    const page = ref(1);

    const sizeOptions = [5, 10, 25, 50, 0]; // 0 = semua
    const sizeValue = computed(() =>
      pageSize.value ? String(pageSize.value) : "all",
    );
    const totalPages = computed(() =>
      pageSize.value
        ? Math.max(1, Math.ceil(props.pos.length / pageSize.value))
        : 1,
    );
    const rangeStart = computed(() =>
      props.pos.length === 0
        ? 0
        : pageSize.value
          ? (page.value - 1) * pageSize.value + 1
          : 1,
    );
    const rangeEnd = computed(() =>
      pageSize.value
        ? Math.min(page.value * pageSize.value, props.pos.length)
        : props.pos.length,
    );
    const pageNumbers = computed(() => {
      const t = totalPages.value;
      let e = Math.min(t, Math.max(1, page.value - 2) + 4);
      const s = Math.max(1, e - 4);
      const arr = [];
      for (let i = s; i <= e; i++) arr.push(i);
      return arr;
    });

    const inPage = (i) =>
      !pageSize.value ||
      (i >= (page.value - 1) * pageSize.value &&
        i < page.value * pageSize.value);
    const setPage = (n) => {
      page.value = Math.min(Math.max(1, n), totalPages.value);
    };
    const onSizeChange = (e) => {
      const v = e.target.value;
      const newSize = v === "all" ? 0 : Number(v);
      pageSize.value = newSize;
      page.value = 1;
      try {
        localStorage.setItem(PAGE_KEY, v);
      } catch (err) {}
    };
    watch(
      () => props.pos.length,
      () => {
        if (page.value > totalPages.value) page.value = totalPages.value;
      },
    );

    // ── Aksi Massal (Pilih Banyak PO) ──
    const selectionMode = ref(false);
    const selectedIds = ref([]);
    const bulkTargetStatus = ref("");
    const isBulkSubmitting = ref(false);
    const showBulkDeleteConfirm = ref(false);
    const bulkDeleteConfirmText = ref("");

    const selectedSet = computed(() => new Set(selectedIds.value));

    const visiblePagePOs = computed(() =>
      props.pos.filter((_, idx) => inPage(idx)),
    );

    const isAllPageSelected = computed(() => {
      if (visiblePagePOs.value.length === 0) return false;
      return visiblePagePOs.value.every((po) => selectedSet.value.has(po.id));
    });

    const selectedPOs = computed(() =>
      props.pos.filter((po) => selectedSet.value.has(po.id)),
    );

    const toggleSelectionMode = () => {
      selectionMode.value = !selectionMode.value;
      if (!selectionMode.value) {
        selectedIds.value = [];
        bulkTargetStatus.value = "";
      }
    };

    const toggleSelectPO = (id) => {
      if (selectedSet.value.has(id)) {
        selectedIds.value = selectedIds.value.filter((x) => x !== id);
      } else {
        selectedIds.value = [...selectedIds.value, id];
      }
    };

    const toggleSelectAllPage = () => {
      const pageIds = visiblePagePOs.value.map((p) => p.id);
      if (isAllPageSelected.value) {
        const pageSet = new Set(pageIds);
        selectedIds.value = selectedIds.value.filter((id) => !pageSet.has(id));
      } else {
        selectedIds.value = [...new Set([...selectedIds.value, ...pageIds])];
      }
    };

    const selectAllFiltered = () => {
      selectedIds.value = props.pos.map((p) => p.id);
    };

    const clearSelection = () => {
      selectedIds.value = [];
      bulkTargetStatus.value = "";
    };

    // Bersihkan ID yang sudah tidak ada di list atau saat pindah sub-tab
    watch(
      () => props.activeSubTab,
      () => {
        selectionMode.value = false;
        clearSelection();
      },
    );
    watch(
      () => props.pos,
      (list) => {
        const valid = new Set((list || []).map((p) => p.id));
        selectedIds.value = selectedIds.value.filter((id) => valid.has(id));
      },
    );

    const applyBulkStatus = async (statusOverride) => {
      const nextStatus = statusOverride || bulkTargetStatus.value;
      if (!nextStatus || selectedIds.value.length === 0) return;
      if (
        !confirm(
          `Ubah status ${selectedIds.value.length} PO terpilih menjadi "${nextStatus}"?`,
        )
      ) {
        return;
      }

      isBulkSubmitting.value = true;
      try {
        const res = await bulkUpdatePoStatus(selectedIds.value, nextStatus);
        const data = await res.json();
        if (res.ok) {
          selectionMode.value = false;
          clearSelection();
          emit("bulk-success", data.message);
        } else {
          alert("Gagal: " + (data.error || "Tidak dapat memperbarui status."));
        }
      } catch (e) {
        console.error("Error bulk status:", e);
        alert("Terjadi kesalahan koneksi server.");
      } finally {
        isBulkSubmitting.value = false;
      }
    };

    const openBulkDeleteModal = () => {
      if (selectedIds.value.length === 0) return;
      bulkDeleteConfirmText.value = "";
      showBulkDeleteConfirm.value = true;
    };

    const confirmBulkDelete = async () => {
      if (bulkDeleteConfirmText.value.trim().toUpperCase() !== "HAPUS") return;
      isBulkSubmitting.value = true;
      try {
        const res = await bulkDeletePOs(selectedIds.value);
        const data = await res.json();
        if (res.ok) {
          showBulkDeleteConfirm.value = false;
          selectionMode.value = false;
          clearSelection();
          emit("bulk-success", data.message);
        } else {
          alert("Gagal: " + (data.error || "Tidak dapat menghapus PO."));
        }
      } catch (e) {
        console.error("Error bulk delete:", e);
        alert("Terjadi kesalahan koneksi server.");
      } finally {
        isBulkSubmitting.value = false;
      }
    };

    const getQtyBadge = (poId) => {
      const list = (props.qtyVerifications || []).filter((v) => v.po_id === poId);
      if (list.some((v) => v.status === "pending_admin")) {
        return { label: "Perlu Verifikasi Qty", cls: "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-300 dark:border-amber-700" };
      }
      if (list.some((v) => v.status === "updated_by_admin")) {
        return { label: "Menunggu Konfirmasi Helper", cls: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700" };
      }
      return null;
    };

    return {
      formatDateTime,
      formatDateOnly,
      getBuyerBadgeClass,
      getStatusBadge,
      getQtyBadge,
      STATUS_OPTIONS,
      sizeValue,
      totalPages,
      rangeStart,
      rangeEnd,
      pageNumbers,
      page,
      inPage,
      setPage,
      onSizeChange,
      selectionMode,
      selectedIds,
      selectedSet,
      selectedPOs,
      isAllPageSelected,
      bulkTargetStatus,
      isBulkSubmitting,
      showBulkDeleteConfirm,
      bulkDeleteConfirmText,
      toggleSelectionMode,
      toggleSelectPO,
      toggleSelectAllPage,
      selectAllFiltered,
      clearSelection,
      applyBulkStatus,
      openBulkDeleteModal,
      confirmBulkDelete,
    };
  },
  template: `
    <div class="bg-white dark:bg-ink-800 rounded-2xl shadow-xs border border-ink-200 dark:border-ink-600 p-5 flex flex-col justify-between lg:col-span-2">
      
      <!-- KOP LAPORAN RESMI KHUSUS CETAK/PDF -->
      <div class="print-header hidden">
         <!-- (Sengaja disembunyikan di layar, khusus print) -->
      </div>

      <div>
        <div class="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 mb-4">
          <div>
            <h2 class="font-display text-base font-bold text-ink-900 dark:text-white">
              Tabel Monitoring PO, Inspeksi &amp; Shipment
            </h2>
            <p class="text-xs font-mono text-ink-400 font-semibold">Total: {{ pos.length }} Record</p>
          </div>

          <div class="flex flex-wrap items-center gap-2 no-print">
            <button
              type="button"
              @click="toggleSelectionMode"
              class="px-3 py-1.5 rounded-xl font-mono text-xs font-bold transition flex items-center gap-1.5 shadow-xs cursor-pointer border"
              :class="selectionMode
                ? 'bg-blue-600 text-white border-blue-600 hover:bg-blue-700'
                : 'bg-blue-50 hover:bg-blue-100 text-blue-800 dark:bg-blue-950/40 dark:text-blue-300 border-blue-300 dark:border-blue-700'"
              title="Pilih banyak PO sekaligus untuk ubah status / shipment / hapus"
            >
              <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
              </svg>
              <span>{{ selectionMode ? 'Batal Pilih' : 'Pilih Banyak' }}</span>
            </button>
            <button @click="$emit('export-excel')" class="px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700 rounded-xl font-mono text-xs font-bold transition flex items-center gap-1.5 shadow-xs cursor-pointer" title="Export Rekap PO ke Excel (.xlsx)">
              <svg class="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" fill="currentColor" viewBox="0 0 20 20">
                <path fill-rule="evenodd" d="M3 4a1 1 0 011-1h12a1 1 0 011 1v12a1 1 0 01-1 1H4a1 1 0 01-1-1V4zm2 2v2h3V6H5zm5 0v2h5V6h-5zm-5 4v2h3v-2H5zm5 0v2h5v-2h-5zm-5 4v2h3v-2H5zm5 0v2h5v-2h-5z" clip-rule="evenodd" />
              </svg>
              <span>Excel (.xlsx)</span>
            </button>
            <button @click="$emit('print-pdf')" class="px-3 py-1.5 bg-ink-100 hover:bg-ink-200 text-ink-800 dark:bg-ink-700 dark:text-ink-100 border border-ink-300 dark:border-ink-600 rounded-xl font-mono text-xs font-bold transition flex items-center gap-1.5 shadow-xs cursor-pointer" title="Cetak Laporan Resmi Standar PT / PDF">
              <svg class="w-3.5 h-3.5 text-ink-600 dark:text-ink-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
              </svg>
              <span>Cetak / PDF</span>
            </button>
          </div>
        </div>

        <div class="overflow-x-auto rounded-xl border border-ink-200 dark:border-ink-600">
          <table class="po-table w-full text-left border-collapse text-xs font-mono">
            <thead>
              <tr class="bg-paper-50 dark:bg-ink-900/60 border-b border-ink-200 dark:border-ink-600 text-[10px] font-mono font-bold text-ink-400 uppercase tracking-wider">
                <th v-if="selectionMode" class="p-2.5 w-10 text-center no-print">
                  <input
                    type="checkbox"
                    :checked="isAllPageSelected"
                    @change="toggleSelectAllPage"
                    class="w-4 h-4 rounded border-ink-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                    aria-label="Pilih semua PO di halaman ini"
                  />
                </th>
                <th class="p-2.5">Buyer / PO &amp; Style</th>
                <th class="p-2.5">Ex-Fty Date / Shipment</th>
                <th class="p-2.5">Breakdown Warna</th>
                <th class="p-2.5">Status &amp; Log Inspeksi</th>
                <th class="p-2.5 text-center no-print">Aksi</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-ink-100 dark:divide-ink-700/60 text-xs">
              <tr v-if="pos.length === 0">
                <td :colspan="selectionMode ? 6 : 5" class="p-6 text-center text-ink-400 font-mono">Tidak ada data PO yang sesuai.</td>
              </tr>
              <tr
                v-for="(po, idx) in pos"
                :key="po.id"
                :class="[
                  { 'page-hidden': !inPage(idx) },
                  selectionMode && selectedSet.has(po.id) ? 'bg-blue-50/70 dark:bg-blue-950/30' : ''
                ]"
                class="po-row hover:bg-paper-50/80 dark:hover:bg-ink-700/20 transition align-top"
              >
                <td v-if="selectionMode" class="p-2.5 text-center align-middle no-print">
                  <input
                    type="checkbox"
                    :checked="selectedSet.has(po.id)"
                    @change="toggleSelectPO(po.id)"
                    class="w-4 h-4 rounded border-ink-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                    :aria-label="'Pilih PO ' + po.po_number"
                  />
                </td>
                <td class="p-2.5 space-y-0.5">
                  <div class="flex items-center gap-1.5">
                    <img v-if="po.buyer_logo" :src="po.buyer_logo" class="w-4 h-4 object-contain no-print" @error="$event.target.style.display='none'" />
                    <span :class="getBuyerBadgeClass(po.buyer)" class="text-[10px] font-mono font-bold">{{ po.buyer }}</span>
                  </div>
                  <div class="font-mono font-bold text-ink-900 dark:text-white text-sm">PO: {{ po.po_number }}</div>
                  <div class="text-[11px] text-ink-500 dark:text-ink-400 font-mono">
                    Style: <b class="text-ink-700 dark:text-ink-200">{{ po.style_code }}</b>
                  </div>
                  <div v-if="getQtyBadge(po.id)" class="pt-0.5">
                    <span :class="getQtyBadge(po.id).cls" class="inline-block px-1.5 py-0.5 rounded text-[9px] font-bold">
                      {{ getQtyBadge(po.id).label }}
                    </span>
                  </div>
                </td>

                <!-- TAMPILAN TANGGAL SHIPMENT DADAKAN (REVISI) -->
                <td data-label="Shipment" class="p-2.5 font-mono">
                  <div v-if="po.revised_ex_fty_date" class="flex flex-col gap-0.5">
                    <span class="text-ink-400 line-through text-[10px]">
                      {{ formatDateOnly(po.ex_fty_date) }}
                    </span>
                    <span class="text-alarm-600 dark:text-alarm-400 font-bold inline-flex items-center gap-1">
                      <svg class="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                      </svg>
                      <span>{{ formatDateOnly(po.revised_ex_fty_date) }}</span>
                    </span>
                    <span class="bg-alarm-100 dark:bg-alarm-900/40 text-alarm-700 dark:text-alarm-300 text-[9px] px-1 py-0.2 rounded w-max font-semibold">
                      REVISI
                    </span>
                  </div>
                  <div v-else>
                    <span class="font-semibold text-ink-700 dark:text-ink-200">
                      {{ formatDateOnly(po.ex_fty_date) }}
                    </span>
                  </div>
                </td>

                <td data-label="Warna &amp; rak" class="p-2.5 space-y-1 font-mono">
                  <div
                    v-for="c in po.colors"
                    :key="c.id"
                    class="text-[11px] py-0.5"
                    :class="(Number(c.carton_qty) || 0) > (Number(c.total_qty) || 0)
                      ? 'bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-700 rounded-lg px-2 py-1 text-rose-700 dark:text-rose-300'
                      : ''"
                  >
                    <span
                      class="font-bold"
                      :class="(Number(c.carton_qty) || 0) > (Number(c.total_qty) || 0) ? 'text-rose-700 dark:text-rose-300' : 'text-ink-800 dark:text-ink-200'"
                    >
                      Col {{ c.color_code }}
                    </span>:
                    <span
                      class="font-semibold"
                      :class="(Number(c.carton_qty) || 0) > (Number(c.total_qty) || 0) ? 'text-rose-700 dark:text-rose-300' : 'text-ink-600 dark:text-ink-300'"
                    >
                      {{ c.total_qty }} Ktn
                    </span>
                    <span
                      v-if="(Number(c.carton_qty) || 0) > (Number(c.total_qty) || 0)"
                      class="block text-[10px] font-bold text-rose-600 dark:text-rose-400"
                    >
                      Fisik {{ c.carton_qty || 0 }} (OVER +{{ (Number(c.carton_qty) || 0) - (Number(c.total_qty) || 0) }})
                    </span>
                    <span class="text-stamp-600 dark:text-stamp-400 text-[10px] block">Rak: {{ c.rack_location || 'BELUM SET' }}</span>
                  </div>
                </td>

                <td data-label="Status" class="p-2.5 space-y-1.5 font-mono">
                  <span :class="getStatusBadge(po.status)" class="text-[10px] font-bold uppercase tracking-wider">{{ po.status }}</span>

                  <div v-if="po.status === 'Inspection Internal'" class="text-[10px] text-indigo-700 dark:text-indigo-300 font-medium bg-indigo-50/80 p-2 rounded-lg border border-indigo-100">
                    <div class="flex justify-between items-center">
                      <span>QC Internal: {{ po.inspection_internal_by || 'Tim QC' }}</span>
                      <button type="button" @click="$emit('open-inspection', po, 'Inspection Internal')" class="text-indigo-600 underline font-bold cursor-pointer no-print">Edit</button>
                    </div>
                    <div class="text-[10px] text-indigo-500">{{ formatDateTime(po.inspection_internal_at) }}</div>
                  </div>

                  <div v-if="po.shipped_at" class="text-[10px] text-emerald-700 dark:text-emerald-300 font-medium bg-emerald-50/80 dark:bg-emerald-950/40 p-2 rounded-lg border border-emerald-200 dark:border-emerald-800/60">
                    <div>Done Shipment: <b>{{ po.shipped_by || 'Helper' }}</b></div>
                    <div class="text-[10px] text-emerald-600 dark:text-emerald-400">{{ formatDateTime(po.shipped_at) }}</div>
                  </div>

                  <select
                    @change="$emit('status-change', po, $event.target.value)"
                    class="block w-full text-[11px] font-mono border border-ink-200 dark:border-ink-600 rounded-lg p-1 bg-white dark:bg-ink-700 text-ink-800 dark:text-white font-semibold focus:ring-1 focus:ring-hazard-500 no-print"
                  >
                    <option disabled value="">Ubah Status Milestone...</option>
                    <option v-for="s in STATUS_OPTIONS" :key="s" :value="s" :selected="po.status === s">{{ s }}</option>
                  </select>
                </td>

                <td class="po-actions p-2.5 text-center align-middle no-print">
                  <div class="flex flex-col gap-1.5 font-mono">
                    <!-- Tombol Tracking Karton V6 -->
                    <button
                      type="button"
                      @click="$emit('open-drawer', po)"
                      class="bg-green-100 hover:bg-green-200 text-green-700 px-2 py-1.5 rounded-lg font-bold text-[11px] transition shadow-sm w-full flex items-center justify-center gap-1"
                    >
                      <svg class="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"></path><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"></path></svg>
                      Tracking
                    </button>
                    
                    <div class="flex gap-1.5 justify-center w-full">
                      <button
                        type="button"
                        @click="$emit('edit', po)"
                        class="bg-ink-100 hover:bg-ink-200 text-ink-800 px-2 py-1 rounded font-semibold text-[11px] transition w-full"
                        title="Edit Master PO"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        @click="$emit('delete', po.id, po.po_number)"
                        class="bg-alarm-50 hover:bg-alarm-100 text-alarm-700 px-2 py-1 rounded font-semibold text-[11px] transition w-full"
                        title="Hapus PO"
                      >
                        Hapus
                      </button>
                    </div>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <!-- Pengaturan Halaman -->
        <div class="pager no-print flex flex-col sm:flex-row items-center justify-between gap-3 mt-4 text-xs font-mono">
          <label class="flex items-center gap-2 font-semibold text-ink-500">
            Tampilkan
            <select :value="sizeValue" @change="onSizeChange" class="px-2 py-1.5 border border-ink-200 rounded-xl bg-paper-50 font-bold">
              <option value="5" :selected="pageSize === 5">5</option>
              <option value="10" :selected="pageSize === 10">10</option>
              <option value="25" :selected="pageSize === 25">25</option>
              <option value="50" :selected="pageSize === 50">50</option>
              <option value="all" :selected="pageSize === 0">Semua</option>
            </select>
          </label>
          <span class="text-ink-400 font-semibold">{{ rangeStart }}&ndash;{{ rangeEnd }} dari {{ pos.length }} PO</span>
          <div v-if="totalPages > 1" class="flex items-center gap-1">
            <button type="button" :disabled="page === 1" @click="setPage(page - 1)" class="pager-btn">&lsaquo;</button>
            <button v-for="n in pageNumbers" :key="n" type="button" @click="setPage(n)" :class="n === page ? 'pager-btn pager-active' : 'pager-btn'">{{ n }}</button>
            <button type="button" :disabled="page === totalPages" @click="setPage(page + 1)" class="pager-btn">&rsaquo;</button>
          </div>
        </div>
      </div>

      <!-- BAR AKSI MASSAL MENGAMBANG -->
      <div
        v-if="selectionMode && selectedIds.length > 0"
        style="bottom: max(1rem, env(safe-area-inset-bottom, 0px));"
        class="fixed left-1/2 -translate-x-1/2 z-[48] w-[calc(100%-1.5rem)] max-w-3xl rounded-2xl border border-blue-400/50 dark:border-blue-600/60 bg-gray-900/95 text-white shadow-2xl backdrop-blur-md p-3 space-y-2.5 no-print"
      >
        <div class="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
          <div class="flex items-center gap-2 flex-wrap">
            <span class="px-2.5 py-1 rounded-full bg-blue-600 font-bold text-white">
              {{ selectedIds.length }} PO dipilih
            </span>
            <button
              v-if="pos.length > selectedIds.length"
              type="button"
              @click="selectAllFiltered"
              class="text-blue-300 hover:text-blue-200 underline font-semibold cursor-pointer"
            >
              Pilih semua ({{ pos.length }})
            </button>
            <button
              type="button"
              @click="clearSelection"
              class="text-gray-400 hover:text-white underline cursor-pointer"
            >
              Kosongkan
            </button>
          </div>
          <button
            type="button"
            @click="toggleSelectionMode"
            class="text-gray-400 hover:text-white text-[11px] font-bold cursor-pointer"
          >
            Tutup
          </button>
        </div>

        <div class="flex flex-wrap items-center gap-2">
          <button
            type="button"
            :disabled="isBulkSubmitting"
            @click="applyBulkStatus('Shipped / Exported')"
            class="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition disabled:opacity-50 cursor-pointer"
          >
            Tandai Shipped
          </button>

          <button
            type="button"
            :disabled="isBulkSubmitting"
            @click="applyBulkStatus('Archived')"
            class="px-3 py-2 rounded-xl bg-slate-700 hover:bg-slate-600 text-white text-xs font-bold transition disabled:opacity-50 cursor-pointer"
          >
            Arsipkan
          </button>

          <div class="flex items-center gap-1.5 flex-1 min-w-[190px]">
            <select
              v-model="bulkTargetStatus"
              :disabled="isBulkSubmitting"
              class="flex-1 bg-gray-800 border border-gray-600 text-white text-xs rounded-xl px-2.5 py-2 focus:ring-1 focus:ring-blue-500"
            >
              <option value="" disabled>-- Pilih status lain --</option>
              <option v-for="s in STATUS_OPTIONS" :key="'bs-' + s" :value="s">{{ s }}</option>
            </select>
            <button
              type="button"
              :disabled="isBulkSubmitting || !bulkTargetStatus"
              @click="applyBulkStatus()"
              class="px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold transition disabled:opacity-50 cursor-pointer shrink-0"
            >
              Terapkan
            </button>
          </div>

          <button
            type="button"
            :disabled="isBulkSubmitting"
            @click="openBulkDeleteModal"
            class="px-3 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold transition disabled:opacity-50 cursor-pointer"
          >
            Hapus ({{ selectedIds.length }})
          </button>
        </div>
      </div>

      <!-- MODAL KONFIRMASI HAPUS MASSAL -->
      <div
        v-if="showBulkDeleteConfirm"
        class="fixed inset-0 z-[80] flex items-center justify-center p-4 no-print"
      >
        <div
          class="absolute inset-0 bg-black/70 backdrop-blur-sm"
          @click="showBulkDeleteConfirm = false"
        ></div>
        <div class="modal-panel relative w-full max-w-md rounded-2xl bg-white dark:bg-gray-800 border border-rose-500/40 shadow-2xl overflow-hidden">
          <div class="px-4 py-3 bg-rose-950/90 border-b border-rose-800 flex items-center justify-between">
            <h3 class="text-sm font-bold text-white">Konfirmasi Hapus Massal ({{ selectedIds.length }} PO)</h3>
            <button type="button" @click="showBulkDeleteConfirm = false" class="text-rose-200 hover:text-white p-1">
              <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" /></svg>
            </button>
          </div>
          <div class="p-4 space-y-3 text-xs font-mono">
            <p class="text-rose-700 dark:text-rose-300 font-semibold leading-relaxed">
              Tindakan ini akan <b>menghapus permanen</b> {{ selectedIds.length }} PO beserta breakdown warna dan riwayat kartonnya:
            </p>
            <div class="max-h-32 overflow-y-auto rounded-xl bg-gray-100 dark:bg-gray-900 p-2.5 space-y-1 border border-gray-200 dark:border-gray-700">
              <div v-for="p in selectedPOs" :key="'bd-' + p.id" class="text-ink-800 dark:text-gray-200">
                • <b>{{ p.po_number }}</b> ({{ p.buyer }})
              </div>
            </div>
            <div>
              <label class="block text-[11px] font-bold text-ink-600 dark:text-gray-300 mb-1">
                Ketik <span class="text-rose-600 dark:text-rose-400">HAPUS</span> untuk melanjutkan:
              </label>
              <input
                v-model="bulkDeleteConfirmText"
                type="text"
                placeholder="HAPUS"
                class="w-full rounded-xl border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 px-3 py-2 text-sm text-ink-900 dark:text-white"
              />
            </div>
          </div>
          <div class="px-4 py-3 bg-gray-50 dark:bg-gray-900/60 border-t border-gray-200 dark:border-gray-700 grid grid-cols-2 gap-2">
            <button
              type="button"
              @click="showBulkDeleteConfirm = false"
              :disabled="isBulkSubmitting"
              class="min-h-[42px] rounded-xl bg-gray-200 dark:bg-gray-700 text-ink-800 dark:text-white font-bold text-xs"
            >
              Batal
            </button>
            <button
              type="button"
              @click="confirmBulkDelete"
              :disabled="isBulkSubmitting || bulkDeleteConfirmText.trim().toUpperCase() !== 'HAPUS'"
              class="min-h-[42px] rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs disabled:opacity-40"
            >
              {{ isBulkSubmitting ? 'Menghapus...' : 'Hapus Permanen' }}
            </button>
          </div>
        </div>
      </div>
    </div>
  `,
};
