import { bulkCreatePO } from "../../api.js";

const { ref, computed } = Vue;

const REQUIRED_PO_FIELDS = ["po_number", "buyer", "style_code", "ex_fty_date"];

const HEADER_ALIASES = {
  po: "po_number",
  ponumber: "po_number",
  no_po: "po_number",
  nomor_po: "po_number",
  buyer_name: "buyer",
  nama_buyer: "buyer",
  style: "style_code",
  stylecode: "style_code",
  kode_style: "style_code",
  shipment: "ex_fty_date",
  shipment_date: "ex_fty_date",
  ex_fty: "ex_fty_date",
  tgl_shipment: "ex_fty_date",
  tanggal_shipment: "ex_fty_date",
  color: "color_code",
  warna: "color_code",
  kode_warna: "color_code",
  target_qty: "total_qty",
  qty: "total_qty",
  target_karton: "total_qty",
  karton: "carton_qty",
  fisik_karton: "carton_qty",
  rak: "rack_location",
  lokasi_rak: "rack_location",
  helper: "helper_name",
};

export default {
  name: "BulkUploadModal",
  props: {
    show: { type: Boolean, required: true },
    existingPoNumbers: { type: Array, default: () => [] },
  },
  emits: ["close", "imported"],
  setup(props, { emit }) {
    const fileInputRef = ref(null);
    const fileName = ref("");
    const isParsing = ref(false);
    const isImporting = ref(false);
    const parseError = ref("");
    const parsedGroups = ref([]);
    const importResult = ref(null);

    const existingSet = computed(
      () =>
        new Set((props.existingPoNumbers || []).map((v) => String(v).trim())),
    );

    const validGroups = computed(() =>
      parsedGroups.value.filter((g) => g.valid),
    );
    const invalidGroups = computed(() =>
      parsedGroups.value.filter((g) => !g.valid),
    );

    const resetState = () => {
      fileName.value = "";
      parsedGroups.value = [];
      parseError.value = "";
      importResult.value = null;
      if (fileInputRef.value) fileInputRef.value.value = "";
    };

    const closeModal = () => {
      resetState();
      emit("close");
    };

    const downloadTemplate = () => {
      if (typeof XLSX === "undefined") {
        parseError.value =
          "Library Excel (SheetJS) belum selesai dimuat. Harap periksa koneksi internet lalu refresh halaman.";
        return;
      }
      const headers = [
        "po_number",
        "buyer",
        "style_code",
        "ex_fty_date",
        "color_code",
        "total_qty",
        "carton_qty",
        "rack_location",
        "helper_name",
      ];
      const example1 = [
        "4702177999",
        "Polo Ralph Lauren",
        "710999999",
        "2026-12-01",
        "018",
        "100",
        "0",
        "R-01",
        "Budi",
      ];
      const example2 = [
        "4702177999",
        "Polo Ralph Lauren",
        "710999999",
        "2026-12-01",
        "019",
        "50",
        "0",
        "R-01",
        "Budi",
      ];
      const ws = XLSX.utils.aoa_to_sheet([headers, example1, example2]);
      ws["!cols"] = headers.map(() => ({ wch: 16 }));
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "Template PO");
      XLSX.writeFile(wb, "template-bulk-po.xlsx");
    };

    const normalizeHeader = (key) => {
      const cleanKey = String(key || "")
        .trim()
        .toLowerCase()
        .replace(/[\s\-]+/g, "_");
      return HEADER_ALIASES[cleanKey] || cleanKey;
    };

    const normalizeDate = (val) => {
      if (val === null || val === undefined || val === "") return "";
      if (val instanceof Date && !isNaN(val)) {
        const y = val.getFullYear();
        const m = String(val.getMonth() + 1).padStart(2, "0");
        const d = String(val.getDate()).padStart(2, "0");
        return `${y}-${m}-${d}`;
      }
      // Dukung format serial date bawaan Excel (misal 46310)
      if (typeof val === "number" && val > 20000 && val < 60000) {
        const dateObj = new Date(Math.round((val - 25569) * 86400 * 1000));
        const y = dateObj.getUTCFullYear();
        const m = String(dateObj.getUTCMonth() + 1).padStart(2, "0");
        const d = String(dateObj.getUTCDate()).padStart(2, "0");
        return `${y}-${m}-${d}`;
      }
      const str = String(val).trim();
      if (/^\d{4}-\d{2}-\d{2}/.test(str)) return str.slice(0, 10);
      // Format DD/MM/YYYY atau DD-MM-YYYY
      const m1 = str.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
      if (m1) {
        const [, d, mo, y] = m1;
        return `${y}-${mo.padStart(2, "0")}-${d.padStart(2, "0")}`;
      }
      return str;
    };

    const parseFile = async (file) => {
      resetState();
      fileName.value = file.name;
      if (typeof XLSX === "undefined") {
        parseError.value =
          "Library Excel (SheetJS) belum selesai dimuat. Harap periksa koneksi lalu refresh halaman.";
        return;
      }
      isParsing.value = true;
      try {
        const data = await file.arrayBuffer();
        const wb = XLSX.read(data, { type: "array", cellDates: true });
        const sheet = wb.Sheets[wb.SheetNames[0]];
        const rawRows = XLSX.utils.sheet_to_json(sheet, { defval: "" });

        if (rawRows.length === 0) {
          parseError.value = "File kosong atau format tidak terbaca.";
          return;
        }

        const normalizedRows = rawRows.map((row) => {
          const out = {};
          Object.keys(row).forEach((k) => {
            out[normalizeHeader(k)] = row[k];
          });
          return out;
        });

        const missingHeader = REQUIRED_PO_FIELDS.find(
          (f) => !(f in normalizedRows[0]),
        );
        if (missingHeader) {
          parseError.value = `Kolom wajib "${missingHeader}" tidak ditemukan di file. Gunakan template yang disediakan.`;
          return;
        }

        // Group baris per PO (po_number sama = 1 PO multi warna)
        const groups = new Map();
        const order = [];
        normalizedRows.forEach((row, idx) => {
          const po_number = String(row.po_number || "").trim();
          const key = po_number || `__blank_${idx}`;
          if (!groups.has(key)) {
            groups.set(key, {
              po_number,
              buyer: String(row.buyer || "").trim(),
              style_code: String(row.style_code || "").trim(),
              ex_fty_date: normalizeDate(row.ex_fty_date),
              colors: [],
              firstRow: idx + 2,
            });
            order.push(key);
          }
          const g = groups.get(key);
          const color_code = String(row.color_code || "").trim();
          if (color_code) {
            g.colors.push({
              color_code,
              total_qty: Number(row.total_qty) || 0,
              carton_qty: Number(row.carton_qty) || 0,
              rack_location: String(row.rack_location || "").trim(),
              helper_name: String(row.helper_name || "").trim(),
            });
          }
        });

        const seen = new Set();
        parsedGroups.value = order.map((key) => {
          const g = groups.get(key);
          let valid = true;
          let reason = "";

          if (!g.po_number || !g.buyer || !g.style_code || !g.ex_fty_date) {
            valid = false;
            reason =
              "Field wajib kosong (po_number / buyer / style_code / ex_fty_date)";
          } else if (existingSet.value.has(g.po_number)) {
            valid = false;
            reason = "PO Number sudah ada di database";
          } else if (seen.has(g.po_number)) {
            valid = false;
            reason = "PO Number duplikat di dalam file ini";
          } else {
            seen.add(g.po_number);
          }

          return { ...g, valid, reason };
        });
      } catch (err) {
        parseError.value =
          "Gagal membaca file. Pastikan formatnya .xlsx, .xls, atau .csv sesuai template.";
      } finally {
        isParsing.value = false;
      }
    };

    const handleFileChange = (e) => {
      const file = e.target.files && e.target.files[0];
      if (file) parseFile(file);
    };

    const confirmImport = async () => {
      const rows = validGroups.value.map((g) => ({
        buyer: g.buyer,
        po_number: g.po_number,
        style_code: g.style_code,
        ex_fty_date: g.ex_fty_date,
        colors: g.colors,
      }));
      if (rows.length === 0) return;

      isImporting.value = true;
      parseError.value = "";
      try {
        const res = await bulkCreatePO(rows);
        const data = await res.json().catch(() => ({}));
        if (res.ok) {
          importResult.value = data;
          emit("imported");
        } else {
          parseError.value = data.error || "Gagal mengimpor data.";
        }
      } catch (err) {
        parseError.value = "Terjadi kesalahan koneksi server.";
      } finally {
        isImporting.value = false;
      }
    };

    return {
      fileInputRef,
      fileName,
      isParsing,
      isImporting,
      parseError,
      parsedGroups,
      validGroups,
      invalidGroups,
      importResult,
      downloadTemplate,
      handleFileChange,
      confirmImport,
      closeModal,
      resetState,
    };
  },
  template: `
    <div v-if="show" class="fixed inset-0 bg-ink-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 overflow-y-auto">
      <div class="modal-panel bg-white dark:bg-ink-800 rounded-2xl max-w-4xl w-full p-6 shadow-2xl border border-ink-200 dark:border-ink-700 my-8 space-y-4">
        <div class="flex justify-between items-center pb-3 border-b border-ink-100 dark:border-ink-700">
          <div class="flex items-center gap-2.5">
            <div class="w-8 h-8 rounded-lg bg-hazard-50 dark:bg-hazard-900/40 text-hazard-600 dark:text-hazard-400 flex items-center justify-center">
              <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
              </svg>
            </div>
            <div>
              <h3 class="text-base font-bold text-ink-900 dark:text-white">
                Upload Massal PO (Excel / CSV)
              </h3>
              <p class="text-[11px] text-ink-400">Impor banyak data PO dan breakdown warnanya sekaligus</p>
            </div>
          </div>
          <button type="button" @click="closeModal" class="p-1.5 rounded-lg text-ink-400 hover:text-ink-600 dark:hover:text-ink-200 hover:bg-ink-100 dark:hover:bg-ink-700 transition" aria-label="Tutup">
            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <!-- STEP 1: Belum ada hasil import -->
        <div v-if="!importResult" class="space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-3 bg-ink-50 dark:bg-ink-700/50 p-3.5 rounded-xl border border-ink-200 dark:border-ink-600">
            <div class="flex items-center gap-2.5">
              <div class="w-8 h-8 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
              </div>
              <div>
                <div class="text-xs font-bold text-ink-800 dark:text-ink-200">Format Template Resmi</div>
                <div class="text-[11px] text-ink-500 dark:text-ink-400">Unduh template .xlsx agar urutan dan nama kolom sesuai</div>
              </div>
            </div>
            <button type="button" @click="downloadTemplate"
              class="text-xs bg-white dark:bg-ink-800 border border-ink-300 dark:border-ink-600 text-ink-800 dark:text-ink-100 px-3.5 py-2 rounded-lg font-bold hover:bg-ink-100 dark:hover:bg-ink-700 transition flex items-center gap-1.5 shadow-xs">
              <svg class="w-4 h-4 text-hazard-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"/>
              </svg>
              <span>Download Template Excel</span>
            </button>
          </div>

          <div>
            <label class="block text-[11px] font-bold text-ink-600 dark:text-ink-300 mb-1.5 uppercase tracking-wider">Pilih File Excel / CSV (.xlsx, .xls, .csv)</label>
            <input
              ref="fileInputRef"
              type="file"
              accept=".xlsx,.xls,.csv"
              @change="handleFileChange"
              class="w-full text-xs file:mr-3 file:py-2.5 file:px-4 file:rounded-xl file:border-0 file:bg-hazard-600 file:text-white file:font-bold file:text-xs file:cursor-pointer bg-white dark:bg-ink-900 border border-ink-300 dark:border-ink-600 rounded-xl text-ink-600 dark:text-ink-300 cursor-pointer"
            />
          </div>

          <div v-if="isParsing" class="text-center text-sm text-ink-400 py-6 flex items-center justify-center gap-2">
            <svg class="animate-spin w-5 h-5 text-hazard-600" fill="none" viewBox="0 0 24 24">
              <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
              <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
            </svg>
            <span>Membaca dan memvalidasi file...</span>
          </div>

          <div v-if="parseError" class="p-3.5 bg-alarm-50 dark:bg-alarm-900/30 border border-alarm-200 dark:border-alarm-800 text-alarm-700 dark:text-alarm-300 rounded-xl text-xs font-semibold flex items-center gap-2">
            <svg class="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/>
            </svg>
            <span>{{ parseError }}</span>
          </div>

          <!-- PREVIEW TABLE -->
          <div v-if="parsedGroups.length > 0 && !isParsing" class="space-y-2">
            <div class="flex items-center justify-between text-xs font-bold">
              <span class="text-stamp-600 dark:text-stamp-400 inline-flex items-center gap-1.5">
                <svg class="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7" />
                </svg>
                <span>{{ validGroups.length }} PO siap diimpor</span>
              </span>
              <span v-if="invalidGroups.length > 0" class="text-alarm-600 dark:text-alarm-400 inline-flex items-center gap-1.5">
                <svg class="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                </svg>
                <span>{{ invalidGroups.length }} PO dilewati (tidak valid)</span>
              </span>
            </div>
            <div class="max-h-80 overflow-y-auto border border-ink-200 dark:border-ink-600 rounded-xl">
              <table class="w-full text-xs">
                <thead class="bg-ink-100/70 dark:bg-ink-700 sticky top-0">
                  <tr class="text-left text-ink-600 dark:text-ink-300 uppercase text-[10px]">
                    <th class="px-3 py-2">Baris</th>
                    <th class="px-3 py-2">PO Number</th>
                    <th class="px-3 py-2">Buyer</th>
                    <th class="px-3 py-2">Style</th>
                    <th class="px-3 py-2">Ex-Fty Date</th>
                    <th class="px-3 py-2">Warna</th>
                    <th class="px-3 py-2">Status</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="g in parsedGroups" :key="g.firstRow"
                    :class="g.valid ? '' : 'bg-alarm-50/60 dark:bg-alarm-900/20'"
                    class="border-t border-ink-100 dark:border-ink-700">
                    <td class="px-3 py-2 text-ink-400 font-mono">{{ g.firstRow }}</td>
                    <td class="px-3 py-2 font-mono font-bold text-ink-900 dark:text-white">{{ g.po_number || '—' }}</td>
                    <td class="px-3 py-2">{{ g.buyer || '—' }}</td>
                    <td class="px-3 py-2 font-mono">{{ g.style_code || '—' }}</td>
                    <td class="px-3 py-2 font-mono">{{ g.ex_fty_date || '—' }}</td>
                    <td class="px-3 py-2">{{ g.colors.length }} warna</td>
                    <td class="px-3 py-2">
                      <span v-if="g.valid" class="text-stamp-600 dark:text-stamp-400 font-bold inline-flex items-center gap-1">
                        <svg class="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M5 13l4 4L19 7" />
                        </svg>
                        <span>Valid</span>
                      </span>
                      <span v-else class="text-alarm-600 dark:text-alarm-400 font-semibold inline-flex items-center gap-1" :title="g.reason">
                        <svg class="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M6 18L18 6M6 6l12 12" />
                        </svg>
                        <span>{{ g.reason }}</span>
                      </span>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <div class="flex space-x-3 pt-3 border-t border-ink-100 dark:border-ink-700">
            <button type="button" @click="closeModal" class="w-1/2 bg-ink-100 dark:bg-ink-700 hover:bg-ink-200 text-ink-700 dark:text-ink-300 py-2.5 rounded-xl text-xs font-bold transition">
              Batal
            </button>
            <button type="button" @click="confirmImport" :disabled="validGroups.length === 0 || isImporting"
              class="w-1/2 bg-hazard-600 hover:bg-hazard-700 disabled:opacity-40 disabled:cursor-not-allowed text-white py-2.5 rounded-xl text-xs font-bold transition shadow-sm flex items-center justify-center gap-2">
              <svg v-if="isImporting" class="animate-spin w-4 h-4 text-white" fill="none" viewBox="0 0 24 24">
                <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
                <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
              </svg>
              <span>{{ isImporting ? 'Mengimpor Data...' : 'Import ' + validGroups.length + ' PO Sekarang' }}</span>
            </button>
          </div>
        </div>

        <!-- STEP 2: Hasil import -->
        <div v-else class="space-y-4">
          <div class="p-4 bg-stamp-50 dark:bg-stamp-900/30 border border-stamp-200 dark:border-stamp-700 rounded-xl text-xs font-semibold text-stamp-700 dark:text-stamp-300 flex items-center gap-2.5">
            <svg class="w-5 h-5 shrink-0 text-stamp-600 dark:text-stamp-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <span>{{ importResult.message }}</span>
          </div>

          <div v-if="importResult.skipped && importResult.skipped.length > 0" class="space-y-2">
            <p class="text-xs font-bold text-ink-600 dark:text-ink-300 uppercase tracking-wider">Detail Baris yang Dilewati:</p>
            <div class="max-h-64 overflow-y-auto border border-ink-200 dark:border-ink-600 rounded-xl">
              <table class="w-full text-xs">
                <thead class="bg-ink-100/70 dark:bg-ink-700 sticky top-0">
                  <tr class="text-left text-ink-600 dark:text-ink-300 uppercase text-[10px]">
                    <th class="px-3 py-2">Baris</th>
                    <th class="px-3 py-2">PO Number</th>
                    <th class="px-3 py-2">Alasan</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="s in importResult.skipped" :key="s.row" class="border-t border-ink-100 dark:border-ink-700">
                    <td class="px-3 py-2 text-ink-400 font-mono">{{ s.row }}</td>
                    <td class="px-3 py-2 font-mono font-bold">{{ s.po_number }}</td>
                    <td class="px-3 py-2 text-alarm-600 dark:text-alarm-400 font-semibold">{{ s.reason }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <div class="flex space-x-3 pt-3 border-t border-ink-100 dark:border-ink-700">
            <button type="button" @click="resetState" class="w-1/2 bg-ink-100 dark:bg-ink-700 hover:bg-ink-200 text-ink-700 dark:text-ink-300 py-2.5 rounded-xl text-xs font-bold transition">
              Upload File Lain
            </button>
            <button type="button" @click="closeModal" class="w-1/2 bg-hazard-600 hover:bg-hazard-700 text-white py-2.5 rounded-xl text-xs font-bold transition shadow-sm">
              Selesai &amp; Tutup
            </button>
          </div>
        </div>
      </div>
    </div>
  `,
};
