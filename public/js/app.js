const { createApp, ref, computed, onMounted } = Vue;

import { DEFAULT_BUYERS } from "./constants.js";
import { isUrgentPO, getLocalDateStr } from "./utils.js";
import * as api from "./api.js";
import { verifyToken } from "./api.js";

import HeaderBar from "./components/HeaderBar.js";
import StatsCards from "./components/StatsCards.js";
import CriticalPanel from "./components/CriticalPanel.js";
import QtyVerificationPanel from "./components/QtyVerificationPanel.js";
import FilterToolbar from "./components/FilterToolbar.js";
import PoCard from "./components/PoCard.js";
import PoTable from "./components/PoTable.js";
import AdminForm from "./components/AdminForm.js";
import InspectionModal from "./components/modals/InspectionModal.js";
import LogoModal from "./components/modals/LogoModal.js";
import EditModal from "./components/modals/EditModal.js";
import PlacementModal from "./components/modals/PlacementModal.js";
import LoginModal from "./components/modals/LoginModal.js";
import UserManagementModal from "./components/modals/UserManagementModal.js";
import AuditTrailModal from "./components/modals/AuditTrailModal.js";
import SkeletonLoader from "./components/SkeletonLoader.js";

// --- KOMPONEN BARU V6 ---
import PoDetailDrawer from "./components/modals/PoDetailDrawer.js";
import CartonInModal from "./components/modals/CartonInModal.js";
import CartonOutModal from "./components/modals/CartonOutModal.js";
import CartonSummaryModal from "./components/modals/CartonSummaryModal.js";
import CriticalModal from "./components/modals/CriticalModal.js";
import QtyVerificationModal from "./components/modals/QtyVerificationModal.js";

// --- KOMPONEN BULK UPLOAD PO ---
import BulkUploadModal from "./components/modals/BulkUploadModal.js";

const app = createApp({
  components: {
    HeaderBar,
    StatsCards,
    CriticalPanel,
    QtyVerificationPanel,
    FilterToolbar,
    PoCard,
    PoTable,
    AdminForm,
    InspectionModal,
    LogoModal,
    EditModal,
    PlacementModal,
    LoginModal,
    UserManagementModal,
    AuditTrailModal,
    SkeletonLoader,
    // --- REGISTER KOMPONEN V6 ---
    PoDetailDrawer,
    CartonInModal,
    CartonOutModal,
    CartonSummaryModal,
    CriticalModal,
    QtyVerificationModal,
    // --- REGISTER BULK UPLOAD PO ---
    BulkUploadModal,
  },
  setup() {
    // State Sesi & Autentikasi
    const currentUser = ref(
      JSON.parse(localStorage.getItem("gcwh_user")) || null,
    );
    const showLoginModal = ref(!currentUser.value);
    const showUserModal = ref(false);
    const showAuditTrailModal = ref(false);
    const showBulkUploadModal = ref(false);

    // Hak tampilan berbasis role. Logika API tetap tidak diubah.
    const isAdmin = computed(
      () => String(currentUser.value?.role || "").toLowerCase() === "admin",
    );

    const logout = () => {
      localStorage.removeItem("gcwh_token");
      localStorage.removeItem("gcwh_user");
      currentUser.value = null;
      window.location.href = "./login.html";
    };

    const onLoginSuccess = (user) => {
      currentUser.value = user;
      showLoginModal.value = false;
      activeTab.value =
        String(user?.role || "").toLowerCase() === "admin" ? "admin" : "helper";
      fetchData();
    };

    // State Aplikasi Utama & Tab Logic
    const isDarkMode = ref(localStorage.getItem("theme") === "dark");
    const activeTab = ref(
      String(currentUser.value?.role || "").toLowerCase() === "admin"
        ? "admin"
        : "helper",
    ); // Admin bebas berpindah, helper terkunci di halaman helper
    const adminSubTab = ref("active"); // 'active' | 'overdue' | 'shipped' | 'archive'
    const isLoading = ref(true);
    const items = ref([]);
    const qtyVerifications = ref([]);
    const buyers = ref([...DEFAULT_BUYERS]);
    const stats = ref({
      total_po: 0,
      total_actual_cartons: 0,
      total_target_cartons: 0,
      total_out_cartons: undefined,
      ready_to_ship: 0,
      shipped_today_count: undefined,
      revised_shipment_count: 0,
    });
    const searchQuery = ref("");
    const selectedBuyerFilter = ref("");
    const selectedStatusFilter = ref("");
    const selectedDateFromFilter = ref("");
    const selectedDateToFilter = ref("");
    const filterUrgentOnly = ref(false);
    const message = ref("");

    // State Modals Lama
    const showPlacementModal = ref(false);
    const showEditModal = ref(false);
    const showInspectionModal = ref(false);
    const showLogoModal = ref(false);

    // --- STATE MODALS V6 (TRACKING KARTON) ---
    const showPoDrawer = ref(false);
    const showCartonInModal = ref(false);
    const showCartonOutModal = ref(false);
    const showCartonSummaryModal = ref(false);
    const cartonSummaryMode = ref("in");
    const showCriticalModal = ref(false);
    const showQtyVerifyModal = ref(false);
    const selectedQtyVerifyItem = ref(null);
    const selectedPO = ref(null); // Menyimpan data PO yang sedang diklik untuk Drawer

    const activePO = ref({});
    const activeColor = ref({});

    // --- FUNGSI TRIGGER DRAWER V6 ---
    const openPoDrawer = (po) => {
      selectedPO.value = po;
      showPoDrawer.value = true;
    };

    const openCartonInModal = (po) => {
      selectedPO.value = po;
      showCartonInModal.value = true;
    };

    const openCartonOutModal = (po) => {
      selectedPO.value = po;
      showCartonOutModal.value = true;
    };

    const openCartonSummary = (mode = "in") => {
      cartonSummaryMode.value = mode;
      showCartonSummaryModal.value = true;
    };

    const openPoFromSummary = (po) => {
      showCartonSummaryModal.value = false;
      openPoDrawer(po);
    };

    const handleUrgentCardClick = () => {
      if (typeof window !== "undefined" && window.innerWidth < 1024) {
        showCriticalModal.value = true;
      } else {
        filterUrgentOnly.value = !filterUrgentOnly.value;
      }
    };

    const openCriticalDrawerFromModal = (po) => {
      showCriticalModal.value = false;
      openPoDrawer(po);
    };

    const form = ref({
      buyer: "",
      customBuyer: "",
      po_number: "",
      style_code: "",
      ex_fty_date: "",
      colors: [{ color_code: "", total_qty: "" }],
    });

    const editForm = ref({
      id: null,
      buyer: "",
      customBuyer: "",
      po_number: "",
      style_code: "",
      ex_fty_date: "",
      revised_ex_fty_date: "",
      shipment_note: "",
      status: "Pending",
      inspector_name: "",
      inspection_datetime: "",
      colors: [],
    });

    const inspectionForm = ref({
      po_id: null,
      targetStatus: "",
      inspector_name: "",
      inspection_datetime: "",
    });

    const placementForm = ref({
      color_id: "",
      carton_qty: "",
      rack_location: "",
      helper_name: "",
    });

    // Toggle Dark & Light Mode
    const toggleTheme = () => {
      isDarkMode.value = !isDarkMode.value;
      const nextTheme = isDarkMode.value ? "dark" : "light";
      document.documentElement.classList.toggle("dark", isDarkMode.value);
      localStorage.setItem("theme", nextTheme);
      const schemeMeta = document.querySelector('meta[name="color-scheme"]');
      if (schemeMeta) schemeMeta.setAttribute("content", nextTheme);
    };

    // API Data Fetching dengan State Loading
    const fetchData = async () => {
      isLoading.value = true;
      try {
        const resBuyers = await api.getBuyers();
        if (resBuyers.ok) {
          const data = await resBuyers.json();
          if (Array.isArray(data) && data.length > 0) buyers.value = data;
        }
      } catch (e) {}

      try {
        const resData = await api.getPOs();
        if (resData.ok) {
          items.value = await resData.json();
          // Jika Drawer sedang terbuka, perbarui data selectedPO secara reaktif
          if (showPoDrawer.value && selectedPO.value) {
            const updatedPO = items.value.find(
              (p) => p.id === selectedPO.value.id,
            );
            if (updatedPO) selectedPO.value = updatedPO;
          }
        }
      } catch (e) {}

      try {
        const resStats = await api.getStats();
        if (resStats.ok) stats.value = await resStats.json();
      } catch (e) {}

      try {
        const resVerify = await api.getQtyVerifications();
        if (resVerify.ok) qtyVerifications.value = await resVerify.json();
      } catch (e) {}

      isLoading.value = false;
    };

    onMounted(async () => {
      if (isDarkMode.value) {
        document.documentElement.classList.add("dark");
      }

      window.addEventListener("gcwh-session-expired", () => {
        logout();
      });

      if (currentUser.value && localStorage.getItem("gcwh_token")) {
        try {
          const res = await verifyToken();
          if (res.ok) {
            fetchData();
          } else {
            logout();
          }
        } catch (e) {
          logout();
        }
      } else if (currentUser.value) {
        logout();
      }
    });

    const resetFilters = () => {
      searchQuery.value = "";
      selectedBuyerFilter.value = "";
      selectedStatusFilter.value = "";
      selectedDateFromFilter.value = "";
      selectedDateToFilter.value = "";
      filterUrgentOnly.value = false;
    };

    const submitPO = async () => {
      const finalBuyer =
        form.value.buyer === "CUSTOM"
          ? form.value.customBuyer
          : form.value.buyer;
      const buyerObj = buyers.value.find((b) => b.name === finalBuyer);

      const payload = {
        buyer: finalBuyer,
        po_number: form.value.po_number,
        style_code: form.value.style_code,
        ex_fty_date: form.value.ex_fty_date,
        buyer_logo: buyerObj ? buyerObj.logo : null,
        colors: form.value.colors,
      };

      const res = await api.createPO(payload);
      if (res.ok) {
        message.value = `Master PO ${payload.po_number} berhasil disimpan!`;
        form.value = {
          buyer: "",
          customBuyer: "",
          po_number: "",
          style_code: "",
          ex_fty_date: "",
          colors: [{ color_code: "", total_qty: "" }],
        };
        fetchData();
        setTimeout(() => (message.value = ""), 4000);
      }
    };

    const openEditModal = (po) => {
      const isStandardBuyer = buyers.value.some((b) => b.name === po.buyer);
      const dateStr = po.ex_fty_date ? po.ex_fty_date.split("T")[0] : "";
      const revisedStr = po.revised_ex_fty_date
        ? po.revised_ex_fty_date.split("T")[0]
        : "";
      const nowISO = new Date().toISOString().slice(0, 16);

      const isInternal = po.status === "Inspection Internal";
      const inspectorName = isInternal
        ? po.inspection_internal_by || ""
        : po.inspection_external_by || "";
      const inspectorDt = isInternal
        ? po.inspection_internal_at
          ? new Date(po.inspection_internal_at).toISOString().slice(0, 16)
          : nowISO
        : po.inspection_external_at
          ? new Date(po.inspection_external_at).toISOString().slice(0, 16)
          : nowISO;

      editForm.value = {
        id: po.id,
        buyer: isStandardBuyer ? po.buyer : "CUSTOM",
        customBuyer: isStandardBuyer ? "" : po.buyer,
        po_number: po.po_number,
        style_code: po.style_code,
        ex_fty_date: dateStr,
        revised_ex_fty_date: revisedStr,
        shipment_note: po.shipment_note || "",
        status: po.status || "Pending",
        inspector_name: inspectorName,
        inspection_datetime: inspectorDt,
        colors: po.colors ? po.colors.map((c) => ({ ...c })) : [],
      };
      showEditModal.value = true;
    };

    const saveEditPO = async () => {
      try {
        const finalBuyer =
          editForm.value.buyer === "CUSTOM"
            ? editForm.value.customBuyer
            : editForm.value.buyer;
        const buyerObj = buyers.value.find((b) => b.name === finalBuyer);

        const payload = {
          buyer: finalBuyer,
          po_number: editForm.value.po_number,
          style_code: editForm.value.style_code,
          ex_fty_date: editForm.value.ex_fty_date,
          revised_ex_fty_date: editForm.value.revised_ex_fty_date || null,
          shipment_note: editForm.value.shipment_note || null,
          status: editForm.value.status || "Pending",
          buyer_logo: buyerObj ? buyerObj.logo : null,
          inspection_internal_by:
            editForm.value.status === "Inspection Internal"
              ? editForm.value.inspector_name
              : null,
          inspection_internal_at:
            editForm.value.status === "Inspection Internal"
              ? editForm.value.inspection_datetime
              : null,
          inspection_external_by:
            editForm.value.status === "Inspection External"
              ? editForm.value.inspector_name
              : null,
          inspection_external_at:
            editForm.value.status === "Inspection External"
              ? editForm.value.inspection_datetime
              : null,
          colors: editForm.value.colors,
        };

        const res = await api.updatePO(editForm.value.id, payload);

        if (res.ok) {
          message.value = `Master PO ${payload.po_number} berhasil diperbarui!`;
          showEditModal.value = false;
          fetchData();
          setTimeout(() => (message.value = ""), 4000);
        } else {
          const errData = await res.json().catch(() => ({}));
          alert(
            "Gagal menyimpan perubahan: " +
              (errData.error || errData.message || "Kesalahan Server"),
          );
        }
      } catch (err) {
        alert("Terjadi kesalahan sistem: " + err.message);
      }
    };

    const openInspectionModalForPO = (po, targetStatus) => {
      const nowISO = new Date().toISOString().slice(0, 16);
      const defaultInspector =
        targetStatus === "Inspection Internal"
          ? po.inspection_internal_by || "Budi (QC Internal)"
          : po.inspection_external_by || "Alex (Intertek Auditor)";

      const existingDt =
        targetStatus === "Inspection Internal"
          ? po.inspection_internal_at
          : po.inspection_external_at;
      const defaultDt = existingDt
        ? new Date(existingDt).toISOString().slice(0, 16)
        : nowISO;

      inspectionForm.value = {
        po_id: po.id,
        targetStatus: targetStatus,
        inspector_name: defaultInspector,
        inspection_datetime: defaultDt,
      };
      showInspectionModal.value = true;
    };

    const handleStatusChange = (po, newStatus) => {
      if (
        newStatus === "Inspection Internal" ||
        newStatus === "Inspection External"
      ) {
        openInspectionModalForPO(po, newStatus);
      } else {
        updateStatus(po.id, newStatus);
      }
    };

    const submitInspection = async () => {
      const res = await api.updatePOStatus(inspectionForm.value.po_id, {
        status: inspectionForm.value.targetStatus,
        inspector_name: inspectionForm.value.inspector_name,
        inspection_datetime: inspectionForm.value.inspection_datetime,
      });
      if (res.ok) {
        message.value = `Status & Log ${inspectionForm.value.targetStatus} berhasil disimpan!`;
        showInspectionModal.value = false;
        fetchData();
        setTimeout(() => (message.value = ""), 3000);
      }
    };

    const SHIPPED_DATES_KEY = "monfg_shipped_dates";
    const loadLocalShippedDates = () => {
      try {
        return JSON.parse(localStorage.getItem(SHIPPED_DATES_KEY)) || {};
      } catch (e) {
        return {};
      }
    };
    const saveLocalShippedDate = (poId, dateStr) => {
      try {
        const map = loadLocalShippedDates();
        if (dateStr) map[poId] = dateStr;
        else delete map[poId];
        localStorage.setItem(SHIPPED_DATES_KEY, JSON.stringify(map));
      } catch (e) {}
    };

    const updateStatus = async (id, status) => {
      const res = await api.updatePOStatus(id, { status });
      if (res.ok) {
        if (status === "Shipped / Exported") {
          saveLocalShippedDate(id, getLocalDateStr());
        } else if (status !== "Archived") {
          saveLocalShippedDate(id, null);
        }
        message.value =
          status === "Shipped / Exported"
            ? "PO berhasil ditandai Shipped hari ini!"
            : "Status PO berhasil diperbarui!";
        fetchData();
        setTimeout(() => (message.value = ""), 3000);
      } else {
        const err = await res.json().catch(() => ({}));
        alert("Gagal memperbarui status: " + (err.error || "Terjadi kesalahan"));
      }
    };

    const confirmDoneShipment = async (po) => {
      if (!po || po.status !== "Ready to Ship") return;
      if (
        !confirm(
          `Konfirmasi PO ${po.po_number} sudah Done Shipment hari ini?\nStatus akan otomatis masuk ke data Shipped (dan pindah ke Archive besok).`,
        )
      ) {
        return;
      }
      const res = await api.updatePOStatus(po.id, {
        status: "Shipped / Exported",
      });
      if (res.ok) {
        saveLocalShippedDate(po.id, getLocalDateStr());
        message.value = `PO ${po.po_number} dikonfirmasi Done Shipment dan masuk ke data Shipped!`;
        showPoDrawer.value = false;
        fetchData();
        setTimeout(() => (message.value = ""), 4000);
      } else {
        const err = await res.json().catch(() => ({}));
        alert("Gagal konfirmasi shipment: " + (err.error || "Terjadi kesalahan"));
      }
    };

    const openUpdateLogoPrompt = async (buyer) => {
      const newUrl = prompt(
        `Masukkan URL Logo Baru untuk ${buyer.name}:`,
        buyer.logo || "",
      );
      if (newUrl !== null && newUrl.trim() !== "") {
        const res = await api.updateBuyerLogo({
          buyer_name: buyer.name,
          logo_url: newUrl.trim(),
        });
        if (res.ok) {
          message.value = `Logo ${buyer.name} berhasil diperbarui!`;
          fetchData();
        }
      }
    };

    const deletePO = async (id, poNumber) => {
      if (confirm(`Yakin mau menghapus PO ${poNumber}?`)) {
        const res = await api.removePO(id);
        if (res.ok) {
          message.value = `PO ${poNumber} berhasil dihapus!`;
          fetchData();
          setTimeout(() => (message.value = ""), 3000);
        }
      }
    };

    // Open Helper Placement Modal (Set Rak Murni)
    const openPlacementModal = (po, color) => {
      activePO.value = po;
      activeColor.value = color;
      placementForm.value = {
        color_id: color.id,
        rack_location: color.rack_location || "",
        // carton_qty & helper_name tidak perlu dikirim lagi dari form ini
        carton_qty: color.carton_qty || 0,
        helper_name:
          color.helper_name || currentUser.value?.username || "Helper",
      };
      showPlacementModal.value = true;
    };

    const savePlacement = async () => {
      const res = await api.updateColorPlacement(placementForm.value);
      if (res.ok) {
        message.value = "Lokasi rak & Qty fisik warna berhasil diperbarui!";
        showPlacementModal.value = false;
        fetchData();
        setTimeout(() => (message.value = ""), 3000);
      }
    };

    // --- VERIFIKASI QTY TARGET (Helper -> Admin -> Helper) ---
    const selectedQtyVerifyPO = computed(() => {
      if (!selectedQtyVerifyItem.value) return null;
      return (
        items.value.find((p) => p.id === selectedQtyVerifyItem.value.po_id) ||
        null
      );
    });

    const openQtyVerifyModal = (item) => {
      if (!item) return;
      selectedQtyVerifyItem.value = item;
      showQtyVerifyModal.value = true;
    };

    const openDetailFromVerifyModal = (po) => {
      if (!po) return;
      openPoDrawer(po);
    };

    const openEditFromVerifyModal = (po) => {
      if (!po) return;
      openVerificationTarget({ po_id: po.id, po_number: po.po_number });
    };

    const saveFinalQtyFromVerify = async ({
      item,
      po,
      colorCode,
      newQty,
      note,
    }) => {
      if (!po) return;
      try {
        const updatedColors = (po.colors || []).map((c) => {
          const match = colorCode
            ? String(c.color_code || "").trim().toLowerCase() ===
              String(colorCode).trim().toLowerCase()
            : (po.colors || []).length === 1;
          return {
            ...c,
            total_qty: match ? newQty : c.total_qty,
          };
        });

        const payload = {
          buyer: po.buyer,
          po_number: po.po_number,
          style_code: po.style_code,
          ex_fty_date: po.ex_fty_date ? po.ex_fty_date.split("T")[0] : "",
          revised_ex_fty_date: po.revised_ex_fty_date
            ? po.revised_ex_fty_date.split("T")[0]
            : null,
          shipment_note: po.shipment_note || null,
          status: po.status || "Pending",
          buyer_logo: po.buyer_logo || null,
          inspection_internal_by: po.inspection_internal_by || null,
          inspection_internal_at: po.inspection_internal_at || null,
          inspection_external_by: po.inspection_external_by || null,
          inspection_external_at: po.inspection_external_at || null,
          colors: updatedColors,
        };

        const res = await api.updatePO(po.id, payload);
        if (res.ok) {
          if (item && item.id) {
            await api
              .resolveQtyVerification(item.id, {
                target_qty_after: newQty,
                resolution_note: note,
              })
              .catch(() => {});
          }
          showQtyVerifyModal.value = false;
          message.value = `Qty target final PO ${po.po_number} berhasil diperbarui menjadi ${newQty} Ktn!`;
          fetchData();
          setTimeout(() => (message.value = ""), 4000);
        } else {
          const err = await res.json().catch(() => ({}));
          alert("Gagal menyimpan qty final: " + (err.error || "Kesalahan server"));
        }
      } catch (e) {
        alert("Gagal terhubung ke server.");
      }
    };

    const submitQtyVerificationRequest = async ({
      po,
      color_id,
      note,
      silent = false,
    }) => {
      if (!po || !po.id) return;
      try {
        const res = await api.requestQtyVerification({
          po_id: po.id,
          color_id: color_id || null,
          note: note || "",
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok) {
          message.value = silent
            ? `Karton masuk disimpan & peringatan revisi qty PO ${po.po_number} dikirim ke Admin.`
            : data.message ||
              `Permintaan verifikasi qty PO ${po.po_number} berhasil dikirim ke Admin.`;
          fetchData();
          setTimeout(() => (message.value = ""), 4500);
        } else if (!silent) {
          alert("Gagal mengirim verifikasi: " + (data.error || "Terjadi kesalahan"));
        }
      } catch (e) {
        if (!silent) alert("Gagal terhubung ke server.");
      }
    };

    const resolveQtyVerification = async (item) => {
      if (!item || !item.id) return;
      try {
        const res = await api.resolveQtyVerification(item.id, {
          resolution_note: "Qty target sudah diverifikasi & sesuai oleh Admin",
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok) {
          message.value =
            data.message || "Verifikasi qty selesai & diteruskan ke Helper.";
          fetchData();
          setTimeout(() => (message.value = ""), 4000);
        } else {
          alert("Gagal memverifikasi: " + (data.error || "Terjadi kesalahan"));
        }
      } catch (e) {
        alert("Gagal terhubung ke server.");
      }
    };

    const acknowledgeQtyVerification = async (item) => {
      if (!item || !item.id) return;
      try {
        const res = await api.acknowledgeQtyVerification(item.id);
        const data = await res.json().catch(() => ({}));
        if (res.ok) {
          message.value =
            data.message || "Perubahan qty target telah dikonfirmasi.";
          fetchData();
          setTimeout(() => (message.value = ""), 3500);
        } else {
          alert("Gagal konfirmasi: " + (data.error || "Terjadi kesalahan"));
        }
      } catch (e) {
        alert("Gagal terhubung ke server.");
      }
    };

    // Klik notifikasi langsung mengarahkan ke PO & aksi yang dituju
    const openVerificationTarget = (item) => {
      if (!item) return;
      const targetPo = items.value.find((p) => p.id === item.po_id);
      if (!targetPo) {
        alert(`PO ${item.po_number || ""} tidak ditemukan di daftar aktif.`);
        return;
      }

      // Reset filter yang berpotensi menyembunyikan PO terkait lalu fokuskan sub-tab
      resetFilters();
      searchQuery.value = targetPo.po_number || "";

      if (isAdmin.value && activeTab.value === "admin") {
        if (isShippedPO(targetPo)) {
          adminSubTab.value = "shipped";
        } else if (targetPo.status === "Archived") {
          adminSubTab.value = "archive";
        } else {
          const shipDate = getEffectiveShipmentDate(targetPo);
          adminSubTab.value =
            shipDate && shipDate < todayStr.value ? "overdue" : "active";
        }
        // Langsung buka EditModal agar Admin bisa tinjau & update total_qty final
        openEditModal(targetPo);
      } else {
        // Mode Helper: langsung buka detail drawer PO terkait
        openPoDrawer(targetPo);
      }
    };

    const exportToExcel = () => {
      const pos = filteredPOs.value && filteredPOs.value.length > 0 ? filteredPOs.value : items.value;
      if (!pos || pos.length === 0) {
        alert("Tidak ada data PO untuk diexport!");
        return;
      }

      const activeTabName = adminSubTab.value || "all";
      const exportDateStr = new Date().toISOString().slice(0, 10);
      const printDateStr = new Date().toLocaleDateString("id-ID");

      // ── Cek Ketersediaan Library SheetJS (XLSX) untuk Export File .xlsx Murni ──
      if (typeof XLSX !== "undefined") {
        const excelRows = [];
        let no = 1;

        pos.forEach((po) => {
          const poNum = po.po_number || "";
          const buyer = po.buyer || "";
          const style = po.style_code || "";
          const status = po.status || "";
          const exFty = po.ex_fty_date ? po.ex_fty_date.split("T")[0] : "";
          const revExFty = po.revised_ex_fty_date
            ? po.revised_ex_fty_date.split("T")[0]
            : "";
          const qtyIn = Number(po.qty_in) || 0;
          const qtyOut = Number(po.qty_out) || 0;
          const colors = po.colors && po.colors.length > 0 ? po.colors : null;

          if (colors) {
            colors.forEach((c) => {
              excelRows.push({
                "NO": no,
                "BUYER": buyer,
                "NO. PO": poNum,
                "STYLE CODE": style,
                "EX-FTY SHIPMENT": exFty,
                "REVISI SHIPMENT": revExFty,
                "KODE WARNA": c.color_code || "-",
                "TARGET KARTON": Number(c.total_qty) || 0,
                "KARTON MASUK": qtyIn,
                "KARTON KELUAR": qtyOut,
                "FISIK RAK": Number(c.carton_qty) || 0,
                "LOKASI RAK": c.rack_location || "BELUM SET",
                "STATUS PO": status,
                "INSPEKSI INTERNAL": po.inspection_internal_by || "-",
                "INSPEKSI EKSTERNAL": po.inspection_external_by || "-",
                "HELPER GUDANG": c.helper_name || "-",
              });
            });
          } else {
            excelRows.push({
              "NO": no,
              "BUYER": buyer,
              "NO. PO": poNum,
              "STYLE CODE": style,
              "EX-FTY SHIPMENT": exFty,
              "REVISI SHIPMENT": revExFty,
              "KODE WARNA": "-",
              "TARGET KARTON": Number(po.total_qty) || 0,
              "KARTON MASUK": qtyIn,
              "KARTON KELUAR": qtyOut,
              "FISIK RAK": 0,
              "LOKASI RAK": "-",
              "STATUS PO": status,
              "INSPEKSI INTERNAL": po.inspection_internal_by || "-",
              "INSPEKSI EKSTERNAL": po.inspection_external_by || "-",
              "HELPER GUDANG": "-",
            });
          }
          no++;
        });

        const ws = XLSX.utils.json_to_sheet(excelRows);
        ws["!cols"] = [
          { wch: 6 },  // NO
          { wch: 22 }, // BUYER
          { wch: 18 }, // NO. PO
          { wch: 16 }, // STYLE CODE
          { wch: 16 }, // EX-FTY SHIPMENT
          { wch: 16 }, // REVISI SHIPMENT
          { wch: 14 }, // KODE WARNA
          { wch: 14 }, // TARGET KARTON
          { wch: 14 }, // KARTON MASUK
          { wch: 14 }, // KARTON KELUAR
          { wch: 12 }, // FISIK RAK
          { wch: 14 }, // LOKASI RAK
          { wch: 20 }, // STATUS PO
          { wch: 20 }, // INSPEKSI INTERNAL
          { wch: 20 }, // INSPEKSI EKSTERNAL
          { wch: 16 }, // HELPER GUDANG
        ];

        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, "Rekapitulasi PO");
        XLSX.writeFile(wb, `MonFG_Rekap_PO_${activeTabName}_${exportDateStr}.xlsx`);
        return;
      }

      // ── Fallback ke Format CSV (UTF-8 BOM) jika Library XLSX Belum Dimuat ──
      let csvContent = "\uFEFF";
      csvContent += `"LAPORAN REKAPITULASI GUDANG - MON-FG (PT. UNGARAN SARI GARMENT)"\r\n`;
      csvContent += `"Kategori Sub-Tab: ${activeTabName.toUpperCase()}"\r\n`;
      csvContent += `"Tanggal Cetak: ${printDateStr}"\r\n\r\n`;
      csvContent += `"NO";"BUYER";"NO PO";"STYLE CODE";"EX-FTY SHIPMENT";"REVISI SHIPMENT";"KODE WARNA";"TARGET KARTON";"KARTON MASUK";"KARTON KELUAR";"FISIK RAK";"LOKASI RAK";"STATUS PO";"INSPEKSI INTERNAL";"INSPEKSI EKSTERNAL";"HELPER"\r\n`;

      let rowNo = 1;
      pos.forEach((po) => {
        const poNum = po.po_number || "";
        const buyer = po.buyer || "";
        const style = po.style_code || "";
        const status = po.status || "";
        const exFty = po.ex_fty_date ? po.ex_fty_date.split("T")[0] : "";
        const revExFty = po.revised_ex_fty_date ? po.revised_ex_fty_date.split("T")[0] : "";
        const qtyIn = Number(po.qty_in) || 0;
        const qtyOut = Number(po.qty_out) || 0;
        const inspInt = po.inspection_internal_by || "-";
        const inspExt = po.inspection_external_by || "-";

        if (po.colors && po.colors.length > 0) {
          po.colors.forEach((c) => {
            const row = [
              rowNo,
              `"${buyer}"`,
              `"${poNum}"`,
              `"${style}"`,
              `"${exFty}"`,
              `"${revExFty}"`,
              `"${c.color_code || ""}"`,
              c.total_qty || 0,
              qtyIn,
              qtyOut,
              c.carton_qty || 0,
              `"${c.rack_location || "-"}"`,
              `"${status}"`,
              `"${inspInt}"`,
              `"${inspExt}"`,
              `"${c.helper_name || "-"}"`,
            ].join(";");
            csvContent += row + "\r\n";
          });
        } else {
          const row = [
            rowNo,
            `"${buyer}"`,
            `"${poNum}"`,
            `"${style}"`,
            `"${exFty}"`,
            `"${revExFty}"`,
            `"-"`,
            po.total_qty || 0,
            qtyIn,
            qtyOut,
            0,
            `"-"`,
            `"${status}"`,
            `"${inspInt}"`,
            `"${inspExt}"`,
            `"-"`,
          ].join(";");
          csvContent += row + "\r\n";
        }
        rowNo++;
      });

      const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.setAttribute(
        "download",
        `MonFG_Rekap_PO_${activeTabName}_${exportDateStr}.csv`,
      );
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    };

    const printReport = async () => {
      const pos = filteredPOs.value && filteredPOs.value.length > 0 ? filteredPOs.value : items.value;
      if (!pos || pos.length === 0) {
        alert("Tidak ada data PO untuk dicetak!");
        return;
      }

      // Buka jendela cetak lebih awal agar tidak diblokir popup blocker
      // saat menunggu data buku mutasi karton dari server.
      const printWin = window.open("", "_blank");
      if (!printWin) {
        alert(
          "Jendela cetak diblokir browser. Izinkan pop-up untuk situs ini lalu coba lagi.",
        );
        return;
      }

      // Label sub-tab untuk judul laporan resmi
      const subTabLabels = {
        active: "LAPORAN PURCHASE ORDER AKTIF & ON-PROCESS",
        overdue: "LAPORAN PURCHASE ORDER OVERDUE / JATUH TEMPO",
        shipped: "LAPORAN PURCHASE ORDER SELESAI KIRIM (SHIPPED)",
        archive: "LAPORAN ARSIP PURCHASE ORDER GUDANG",
      };
      const reportTitle =
        subTabLabels[adminSubTab.value] || "LAPORAN MONITORING PURCHASE ORDER (PO) & SHIPMENT";

      const now = new Date();
      const printDate = now.toLocaleDateString("id-ID", {
        weekday: "long",
        year: "numeric",
        month: "long",
        day: "numeric",
      });
      const printTime = now.toLocaleTimeString("id-ID", {
        hour: "2-digit",
        minute: "2-digit",
      });

      // ── Generate Nomor Formulir / Kode Unik Setiap Pencetakan ──
      const yyyy = now.getFullYear();
      const mm = String(now.getMonth() + 1).padStart(2, "0");
      const dd = String(now.getDate()).padStart(2, "0");
      const randToken = Math.floor(1000 + Math.random() * 9000);
      const noFormulir = `FRM-WHS-PO-${yyyy}${mm}${dd}-${randToken}`;

      const printedBy = currentUser.value
        ? `${currentUser.value.full_name || currentUser.value.username} (${(currentUser.value.role || "Admin").toUpperCase()})`
        : "Administrator Gudang";

      // ── Kalkulasi Metrik & Summary Real-time ──
      const totalPO = pos.length;
      const totalKartonTarget = pos.reduce(
        (s, po) =>
          s +
          (po.colors && po.colors.length > 0
            ? po.colors.reduce((cs, c) => cs + (Number(c.total_qty) || 0), 0)
            : Number(po.total_qty) || 0),
        0,
      );
      const totalKartonMasuk = pos.reduce(
        (s, po) => s + (Number(po.qty_in) || 0),
        0,
      );
      const totalKartonKeluar = pos.reduce(
        (s, po) => s + (Number(po.qty_out) || 0),
        0,
      );
      const totalKartonFisik = pos.reduce(
        (s, po) =>
          s +
          (po.colors && po.colors.length > 0
            ? po.colors.reduce((cs, c) => cs + (Number(c.carton_qty) || 0), 0)
            : 0),
        0,
      );

      const pctRealisasi =
        totalKartonTarget > 0
          ? ((totalKartonMasuk / totalKartonTarget) * 100).toFixed(1)
          : "0.0";

      const statusCount = {};
      pos.forEach((po) => {
        const st = po.status || "Pending";
        statusCount[st] = (statusCount[st] || 0) + 1;
      });

      const statusBadgeStyle = (s) => {
        const m = {
          Pending: "background:#f1f5f9;color:#334155;border:1px solid #cbd5e1;",
          "Inspection Internal": "background:#eef2ff;color:#3730a3;border:1px solid #c7d2fe;",
          "Inspection External": "background:#faf5ff;color:#6b21a8;border:1px solid #e9d5ff;",
          "Ready to Ship": "background:#e0f2fe;color:#0369a1;border:1px solid #bae6fd;",
          Shipped: "background:#ecfdf5;color:#065f46;border:1px solid #a7f3d0;",
          Archived: "background:#f8fafc;color:#64748b;border:1px solid #e2e8f0;",
        };
        return m[s] || "background:#f1f5f9;color:#334155;border:1px solid #cbd5e1;";
      };

      // ── Susun Baris Tabel Data ──
      let rows = "";
      pos.forEach((po, idx) => {
        const exFty = po.ex_fty_date ? po.ex_fty_date.split("T")[0] : "-";
        const revised = po.revised_ex_fty_date
          ? po.revised_ex_fty_date.split("T")[0]
          : null;
        const shipDate = revised || exFty;
        const colors = po.colors || [];
        const rowspan = Math.max(colors.length, 1);
        const isOverdue =
          shipDate < now.toISOString().split("T")[0] &&
          !["Shipped", "Archived"].includes(po.status);

        const rowBg = idx % 2 === 0 ? "#ffffff" : "#f8fafc";
        const qtyIn = Number(po.qty_in) || 0;
        const qtyOut = Number(po.qty_out) || 0;

        // Kolom Karton Masuk (data karton masuk terinput dari detail PO)
        const cellKtnMasuk = `
          <td rowspan="${rowspan}" style="text-align:center;vertical-align:middle;background:${rowBg};border:1px solid #cbd5e1;">
            <div style="font-size:12px;font-weight:800;font-family:Consolas, monospace;color:#047857">
              ${qtyIn.toLocaleString("id-ID")}
            </div>
            <div style="font-size:8px;color:#64748b;text-transform:uppercase;letter-spacing:0.3px">Ktn Masuk</div>
            ${qtyOut > 0 ? `<div style="font-size:8px;color:#be123c;font-weight:700;margin-top:2px">Keluar: ${qtyOut.toLocaleString("id-ID")}</div>` : ""}
          </td>
        `;

        // Kolom Karton Keluar (mutasi PA4 -> PA3)
        const cellKtnKeluar = `
          <td rowspan="${rowspan}" style="text-align:center;vertical-align:middle;background:${rowBg};border:1px solid #cbd5e1;">
            <div style="font-size:12px;font-weight:800;font-family:Consolas, monospace;color:${qtyOut > 0 ? "#be123c" : "#94a3b8"}">
              ${qtyOut.toLocaleString("id-ID")}
            </div>
            <div style="font-size:8px;color:#64748b;text-transform:uppercase;letter-spacing:0.3px">Ke PA3</div>
          </td>
        `;

        // Kolom Sisa Sistem = Masuk - Keluar
        const sisaSistem = Math.max(0, qtyIn - qtyOut);
        const cellSisa = `
          <td rowspan="${rowspan}" style="text-align:center;vertical-align:middle;background:${rowBg};border:1px solid #cbd5e1;">
            <div style="font-size:12px;font-weight:800;font-family:Consolas, monospace;color:#0f2744">
              ${sisaSistem.toLocaleString("id-ID")}
            </div>
            <div style="font-size:8px;color:#64748b;text-transform:uppercase;letter-spacing:0.3px">Sisa Sistem</div>
          </td>
        `;

        if (colors.length === 0) {
          rows += `
            <tr style="background:${rowBg}">
              <td style="text-align:center;font-weight:700;color:#64748b;border:1px solid #cbd5e1">${idx + 1}</td>
              <td style="border:1px solid #cbd5e1">
                <span style="font-size:9px;font-weight:800;color:#0f2744;text-transform:uppercase">${po.buyer || "-"}</span>
              </td>
              <td style="font-weight:800;font-family:Consolas, monospace;font-size:11px;color:#0f2744;border:1px solid #cbd5e1">${po.po_number || "-"}</td>
              <td style="font-family:Consolas, monospace;font-size:10px;font-weight:600;color:#334155;border:1px solid #cbd5e1">${po.style_code || "-"}</td>
              <td style="font-family:Consolas, monospace;text-align:center;border:1px solid #cbd5e1;${isOverdue ? "color:#be123c;font-weight:800;" : "color:#1e293b;"}">
                ${revised ? `<span style="text-decoration:line-through;color:#94a3b8;font-size:9px">${exFty}</span><br><span style="color:#be123c;font-weight:800">${revised} [REV]</span>` : shipDate}
              </td>
              <td style="text-align:center;color:#94a3b8;border:1px solid #cbd5e1">-</td>
              <td style="text-align:right;font-weight:700;font-family:Consolas, monospace;font-size:11px;border:1px solid #cbd5e1">${(po.total_qty || 0).toLocaleString("id-ID")}</td>
              ${cellKtnMasuk}
              ${cellKtnKeluar}
              ${cellSisa}
              <td style="text-align:right;font-weight:700;font-family:Consolas, monospace;font-size:11px;color:#64748b;border:1px solid #cbd5e1">-</td>
              <td style="text-align:center;color:#94a3b8;border:1px solid #cbd5e1">-</td>
              <td style="text-align:center;border:1px solid #cbd5e1">
                <span style="${statusBadgeStyle(po.status)};padding:3px 8px;border-radius:6px;font-size:9px;font-weight:800;text-transform:uppercase;letter-spacing:0.3px;display:inline-block">${po.status || "-"}</span>
              </td>
            </tr>`;
        } else {
          colors.forEach((c, ci) => {
            const isFirst = ci === 0;
            const targetColorQty = Number(c.total_qty) || 0;
            const fisikColorQty = Number(c.carton_qty) || 0;
            const rackLoc = c.rack_location && c.rack_location !== "-" && c.rack_location !== "BELUM SET"
              ? c.rack_location
              : "BELUM SET";
            const isRackSet = rackLoc !== "BELUM SET";

            rows += `
              <tr style="background:${rowBg}">
                ${isFirst ? `<td rowspan="${rowspan}" style="text-align:center;font-weight:700;color:#64748b;vertical-align:middle;border:1px solid #cbd5e1">${idx + 1}</td>` : ""}
                ${isFirst ? `<td rowspan="${rowspan}" style="vertical-align:middle;border:1px solid #cbd5e1"><span style="font-size:10px;font-weight:800;color:#0f2744;text-transform:uppercase">${po.buyer || "-"}</span></td>` : ""}
                ${isFirst ? `<td rowspan="${rowspan}" style="font-weight:800;font-family:Consolas, monospace;font-size:11px;color:#0f2744;vertical-align:middle;border:1px solid #cbd5e1">${po.po_number || "-"}</td>` : ""}
                ${isFirst ? `<td rowspan="${rowspan}" style="font-family:Consolas, monospace;font-size:10px;font-weight:600;color:#334155;vertical-align:middle;border:1px solid #cbd5e1">${po.style_code || "-"}</td>` : ""}
                ${
                  isFirst
                    ? `<td rowspan="${rowspan}" style="font-family:Consolas, monospace;text-align:center;vertical-align:middle;border:1px solid #cbd5e1;${isOverdue ? "color:#be123c;font-weight:800;" : "color:#1e293b;"}">
                  ${revised ? `<span style="text-decoration:line-through;color:#94a3b8;font-size:9px">${exFty}</span><br><span style="color:#be123c;font-weight:800">${revised} [REV]</span>` : shipDate}
                </td>`
                    : ""
                }
                <td style="font-family:Consolas, monospace;font-size:10px;font-weight:700;text-align:center;color:#0f2744;border:1px solid #cbd5e1">${c.color_code || "-"}</td>
                <td style="text-align:right;font-weight:700;font-family:Consolas, monospace;font-size:11px;color:#0f2744;border:1px solid #cbd5e1">${targetColorQty.toLocaleString("id-ID")}</td>
                ${isFirst ? cellKtnMasuk : ""}
                ${isFirst ? cellKtnKeluar : ""}
                ${isFirst ? cellSisa : ""}
                <td style="text-align:right;font-weight:700;font-family:Consolas, monospace;font-size:11px;color:#0f2744;border:1px solid #cbd5e1">${fisikColorQty.toLocaleString("id-ID")}</td>
                <td style="text-align:center;font-family:Consolas, monospace;font-size:10px;font-weight:700;border:1px solid #cbd5e1;color:${isRackSet ? "#0f2744" : "#be123c"}">
                  ${isRackSet ? rackLoc : '<span style="background:#fff1f2;color:#be123c;padding:1px 5px;border-radius:4px;border:1px solid #fecdd3">BELUM SET</span>'}
                </td>
                ${
                  isFirst
                    ? `<td rowspan="${rowspan}" style="text-align:center;vertical-align:middle;border:1px solid #cbd5e1">
                  <span style="${statusBadgeStyle(po.status)};padding:3px 8px;border-radius:6px;font-size:9px;font-weight:800;text-transform:uppercase;letter-spacing:0.3px;display:inline-block">${po.status || "-"}</span>
                </td>`
                    : ""
                }
              </tr>`;
          });
        }
      });

      // ── Status Pills Mini Summary ──
      const statusPills = Object.entries(statusCount)
        .map(
          ([s, n]) =>
            `<span style="${statusBadgeStyle(s)};padding:3px 10px;border-radius:6px;font-size:9px;font-weight:800;margin-right:6px;display:inline-block">
              ${s.toUpperCase()}: <b style="font-size:11px">${n}</b>
            </span>`,
        )
        .join("");

      // ── Buku Mutasi Karton (Audit Fisik vs Sistem) ──
      let ledgerRowsHtml = "";
      let totalLedgerIn = 0;
      let totalLedgerOut = 0;
      let ledgerCount = 0;
      try {
        const ledgerRes = await api.getCartonLedger({});
        if (ledgerRes.ok) {
          const ledger = await ledgerRes.json();
          const poIds = new Set(pos.map((p) => p.id));
          const filtered = ledger.filter((l) => poIds.has(l.po_id));
          ledgerCount = filtered.length;

          filtered.forEach((l, i) => {
            const isVoid = Boolean(l.voided_at);
            if (!isVoid) {
              if (l.type === "IN") totalLedgerIn += Number(l.quantity) || 0;
              else totalLedgerOut += Number(l.quantity) || 0;
            }
            const dt = l.recorded_at
              ? new Date(l.recorded_at).toLocaleString("id-ID", {
                  day: "2-digit",
                  month: "2-digit",
                  year: "numeric",
                  hour: "2-digit",
                  minute: "2-digit",
                })
              : "-";
            const zebra = i % 2 === 0 ? "#ffffff" : "#f8fafc";
            ledgerRowsHtml += `
              <tr style="background:${isVoid ? "#fef2f2" : zebra};${isVoid ? "text-decoration:line-through;color:#94a3b8;" : ""}">
                <td style="text-align:center;border:1px solid #cbd5e1;color:#64748b">${i + 1}</td>
                <td style="border:1px solid #cbd5e1;font-family:Consolas, monospace;font-size:9px">${dt}</td>
                <td style="border:1px solid #cbd5e1;font-weight:700;font-size:9px">${l.po_number || "-"}</td>
                <td style="border:1px solid #cbd5e1;font-size:9px">${l.buyer || "-"}</td>
                <td style="border:1px solid #cbd5e1;text-align:center;font-family:Consolas, monospace;font-size:9px">${l.color_code || "-"}</td>
                <td style="border:1px solid #cbd5e1;text-align:center;font-weight:800;font-size:9px;color:${l.type === "IN" ? "#047857" : "#be123c"}">${l.type}</td>
                <td style="border:1px solid #cbd5e1;text-align:center;font-family:Consolas, monospace;font-weight:700;font-size:9px">${Number(l.quantity).toLocaleString("id-ID")}</td>
                <td style="border:1px solid #cbd5e1;font-size:9px">${l.reason || "-"}</td>
                <td style="border:1px solid #cbd5e1;font-size:9px">${l.recorded_by_name || "-"}</td>
                <td style="border:1px solid #cbd5e1;font-size:9px">${isVoid ? `<span style="color:#be123c;font-weight:800;text-decoration:none;display:inline-block">DIBATALKAN</span><br>${l.void_reason || ""}` : (l.notes || "-")}</td>
              </tr>`;
          });
        }
      } catch (e) {
        console.error("Gagal mengambil buku mutasi karton:", e);
      }

      const ledgerSection = `
  <!-- ── 4B. BUKU MUTASI KARTON (AUDIT) ── -->
  <div style="page-break-before:always;margin-top:6px">
    <div class="report-header" style="text-align:left;margin-bottom:6px">
      <div class="report-title" style="font-size:11.5px">LAMPIRAN — BUKU MUTASI KARTON</div>
      <div class="report-subtitle" style="text-align:left">
        Setiap baris mencatat 1 transaksi karton masuk/keluar. Baris bertanda DIBATALKAN sudah dinetralkan dan tidak dihitung dalam total.
      </div>
    </div>

    <div class="summary-box" style="padding:6px 12px">
      <div class="metric-group">
        <div class="metric-item"><div class="val">${ledgerCount}</div><div class="lbl">Total Transaksi</div></div>
        <div class="metric-sep"></div>
        <div class="metric-item"><div class="val green">${totalLedgerIn.toLocaleString("id-ID")}</div><div class="lbl">Ktn Masuk</div></div>
        <div class="metric-sep"></div>
        <div class="metric-item"><div class="val red">${totalLedgerOut.toLocaleString("id-ID")}</div><div class="lbl">Ktn Keluar</div></div>
        <div class="metric-sep"></div>
        <div class="metric-item"><div class="val">${Math.max(0, totalLedgerIn - totalLedgerOut).toLocaleString("id-ID")}</div><div class="lbl">Sisa Sistem</div></div>
      </div>
    </div>

    <table class="data-table">
      <thead>
        <tr>
          <th style="width:24px" class="center">No</th>
          <th style="width:86px">Waktu</th>
          <th style="width:80px">No. PO</th>
          <th style="width:88px">Buyer</th>
          <th style="width:44px" class="center">Warna</th>
          <th style="width:40px" class="center">Tipe</th>
          <th style="width:44px" class="center">Qty</th>
          <th style="width:95px">Alasan</th>
          <th style="width:70px">Operator</th>
          <th>Catatan / Status Koreksi</th>
        </tr>
      </thead>
      <tbody>
        ${ledgerRowsHtml || `<tr><td colspan="10" style="text-align:center;padding:14px;color:#64748b">Belum ada transaksi karton pada PO yang ditampilkan.</td></tr>`}
      </tbody>
    </table>
  </div>
`;

      // ── Template HTML Dokumen Standar Laporan PT ──
      const html = `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8">
  <title>${reportTitle} [${noFormulir}] — PT. UNGARAN SARI GARMENT</title>
  <style>
    @page { 
      size: A4 landscape; 
      margin: 10mm 12mm 12mm 12mm; 
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { 
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; 
      font-size: 10px; 
      color: #0f172a; 
      background: #fff; 
      line-height: 1.35;
    }

    /* ── KOP SURAT FORMAL STANDAR PT ── */
    .kop-wrapper {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding-bottom: 8px;
    }
    .kop-brand {
      display: flex;
      align-items: center;
    }
    .kop-brand img {
      height: 52px;
      width: auto;
      max-width: 280px;
      object-fit: contain;
      display: block;
    }

    /* ── KOTAK DOKUMEN KONTROL RESMI ── */
    .kop-control {
      border: 1px solid #cbd5e1;
      border-radius: 6px;
      background: #f8fafc;
      padding: 6px 10px;
      font-size: 8.5px;
      min-width: 230px;
      text-align: left;
    }
    .kop-control table {
      width: 100%;
      border-collapse: collapse;
    }
    .kop-control td {
      padding: 1.5px 3px;
      border: none !important;
    }
    .kop-control td.lbl {
      color: #64748b;
      font-weight: 600;
      width: 80px;
    }
    .kop-control td.val {
      color: #0f2744;
      font-weight: 700;
      font-family: Consolas, monospace;
    }

    /* ── GARIS GANDA KOP RESMI PT ── */
    .kop-divider {
      margin-top: 4px;
      margin-bottom: 10px;
      border-top: 2.5px solid #0f2744;
      border-bottom: 1px solid #0f2744;
      height: 3px;
    }

    /* ── JUDUL LAPORAN ── */
    .report-header {
      text-align: center;
      margin-bottom: 10px;
    }
    .report-title {
      font-size: 13px;
      font-weight: 900;
      color: #0f2744;
      letter-spacing: 0.5px;
      text-transform: uppercase;
    }
    .report-subtitle {
      font-size: 9px;
      color: #64748b;
      font-weight: 600;
      margin-top: 1px;
    }

    /* ── EXECUTIVE SUMMARY METRICS ── */
    .summary-box {
      background: #f8fafc;
      border: 1.5px solid #cbd5e1;
      border-radius: 8px;
      padding: 8px 12px;
      margin-bottom: 10px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 8px;
    }
    .metric-group {
      display: flex;
      align-items: center;
      gap: 14px;
    }
    .metric-item {
      text-align: center;
    }
    .metric-item .val {
      font-size: 15px;
      font-weight: 900;
      font-family: Consolas, monospace;
      color: #0f2744;
      line-height: 1;
    }
    .metric-item .val.green { color: #047857; }
    .metric-item .val.red   { color: #be123c; }
    .metric-item .lbl {
      font-size: 8px;
      font-weight: 700;
      color: #64748b;
      text-transform: uppercase;
      letter-spacing: 0.3px;
      margin-top: 3px;
    }
    .metric-sep {
      width: 1px;
      height: 24px;
      background: #cbd5e1;
    }
    .status-summary {
      display: flex;
      flex-wrap: wrap;
      gap: 4px;
      align-items: center;
    }

    /* ── TABEL UTAMA LAPORAN ── */
    table.data-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 9.5px;
      border: 1.5px solid #0f2744;
    }
    table.data-table thead tr {
      background: #0f2744;
      color: #ffffff;
    }
    table.data-table th {
      padding: 6px 5px;
      font-weight: 800;
      font-size: 8.5px;
      text-transform: uppercase;
      letter-spacing: 0.4px;
      border: 1px solid #1e3a5f;
      text-align: left;
    }
    table.data-table th.center { text-align: center; }
    table.data-table th.right  { text-align: right; }
    table.data-table td {
      padding: 4px 6px;
      vertical-align: middle;
      border: 1px solid #cbd5e1;
    }
    table.data-table tfoot tr {
      background: #f1f5f9;
      font-weight: 800;
      border-top: 2px solid #0f2744;
      border-bottom: 2.5px double #0f2744;
    }
    table.data-table tfoot td {
      padding: 5px 6px;
      font-size: 9.5px;
      border: 1px solid #cbd5e1;
    }

    /* ── LEMBAR PENGESAHAN / SIGNATURE ── */
    .signature-section {
      margin-top: 14px;
      display: flex;
      justify-content: space-between;
      page-break-inside: avoid;
    }
    .sig-meta {
      width: 38%;
      font-size: 8px;
      color: #64748b;
      line-height: 1.5;
    }
    .sig-meta .note-title {
      font-weight: 800;
      color: #0f2744;
      text-transform: uppercase;
      margin-bottom: 2px;
    }
    .sig-boxes {
      width: 60%;
      display: flex;
      justify-content: flex-end;
      gap: 20px;
    }
    .sig-card {
      width: 140px;
      text-align: center;
      font-size: 8.5px;
    }
    .sig-card .sig-role {
      font-weight: 800;
      color: #0f2744;
      text-transform: uppercase;
      margin-bottom: 2px;
    }
    .sig-card .sig-date {
      font-size: 8px;
      color: #64748b;
      margin-bottom: 40px;
    }
    .sig-card .sig-line {
      border-bottom: 1px solid #0f2744;
      margin-bottom: 3px;
    }
    .sig-card .sig-name {
      font-weight: 700;
      color: #0f2744;
      font-size: 8.5px;
    }

    @media print {
      body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
      .no-print { display: none !important; }
    }
  </style>
</head>
<body>

  <!-- ── 1. KOP SURAT RESMI PT ── -->
  <div class="kop-wrapper">
    <div class="kop-brand">
      <img src="./asset/logo-pt-ungaran-sari-garment.png" alt="PT. UNGARAN SARI GARMENT" />
    </div>
    <div class="kop-control">
      <table>
        <tr>
          <td class="lbl">No. Formulir</td>
          <td class="val">: ${noFormulir}</td>
        </tr>
        <tr>
          <td class="lbl">Klasifikasi</td>
          <td class="val">: INTERNAL REPORT</td>
        </tr>
        <tr>
          <td class="lbl">Waktu Cetak</td>
          <td class="val">: ${printDate}, ${printTime} WIB</td>
        </tr>
        <tr>
          <td class="lbl">Operator Cetak</td>
          <td class="val">: ${printedBy}</td>
        </tr>
      </table>
    </div>
  </div>

  <div class="kop-divider"></div>

  <!-- ── 2. JUDUL LAPORAN ── -->
  <div class="report-header">
    <div class="report-title">${reportTitle}</div>
    <div class="report-subtitle">Rekapitulasi Fisik Karton, Mutasi Masuk/Keluar &amp; Status Kesiapan Pengiriman</div>
  </div>

  <!-- ── 3. EXECUTIVE SUMMARY METRICS ── -->
  <div class="summary-box">
    <div class="metric-group">
      <div class="metric-item">
        <div class="val">${totalPO}</div>
        <div class="lbl">Total PO</div>
      </div>
      <div class="metric-sep"></div>
      <div class="metric-item">
        <div class="val">${totalKartonTarget.toLocaleString("id-ID")}</div>
        <div class="lbl">Target Karton</div>
      </div>
      <div class="metric-sep"></div>
      <div class="metric-item">
        <div class="val green">${totalKartonMasuk.toLocaleString("id-ID")}</div>
        <div class="lbl">Karton Masuk (${pctRealisasi}%)</div>
      </div>
      <div class="metric-sep"></div>
      <div class="metric-item">
        <div class="val red">${totalKartonKeluar.toLocaleString("id-ID")}</div>
        <div class="lbl">Karton Keluar</div>
      </div>
      <div class="metric-sep"></div>
      <div class="metric-item">
        <div class="val">${totalKartonFisik.toLocaleString("id-ID")}</div>
        <div class="lbl">Fisik di Rak</div>
      </div>
    </div>

    <div class="status-summary">
      ${statusPills}
    </div>
  </div>

  <!-- ── 4. TABEL DATA RESMI ── -->
  <table class="data-table">
    <thead>
      <tr>
        <th style="width:26px" class="center">No</th>
        <th style="width:88px">Buyer</th>
        <th style="width:88px">No. PO</th>
        <th style="width:78px">Style Code</th>
        <th style="width:78px" class="center">Ex-Fty / Shipment</th>
        <th style="width:58px" class="center">Warna</th>
        <th style="width:60px" class="right">Target Ktn</th>
        <th style="width:62px" class="center">Ktn Masuk</th>
        <th style="width:58px" class="center">Ktn Keluar</th>
        <th style="width:62px" class="center">Sisa Sistem</th>
        <th style="width:58px" class="right">Fisik Rak</th>
        <th style="width:70px" class="center">Lokasi Rak</th>
        <th style="width:88px" class="center">Status</th>
      </tr>
    </thead>
    <tbody>
      ${rows}
    </tbody>
    <tfoot>
      <tr>
        <td colspan="6" style="text-align:right;font-weight:800;color:#0f2744;text-transform:uppercase;letter-spacing:0.5px">TOTAL AKUMULASI GUDANG:</td>
        <td style="text-align:right;font-weight:900;font-family:Consolas, monospace;color:#0f2744;font-size:10.5px">${totalKartonTarget.toLocaleString("id-ID")}</td>
        <td style="text-align:center;font-weight:900;font-family:Consolas, monospace;color:#047857;font-size:10.5px">${totalKartonMasuk.toLocaleString("id-ID")}</td>
        <td style="text-align:center;font-weight:900;font-family:Consolas, monospace;color:#be123c;font-size:10.5px">${totalKartonKeluar.toLocaleString("id-ID")}</td>
        <td style="text-align:center;font-weight:900;font-family:Consolas, monospace;color:#0f2744;font-size:10.5px">${Math.max(0, totalKartonMasuk - totalKartonKeluar).toLocaleString("id-ID")}</td>
        <td style="text-align:right;font-weight:900;font-family:Consolas, monospace;color:#0f2744;font-size:10.5px">${totalKartonFisik.toLocaleString("id-ID")}</td>
        <td colspan="2" style="text-align:center;font-size:8.5px;color:#64748b">Verified by Mon-FG System</td>
      </tr>
    </tfoot>
  </table>

  ${ledgerSection}

  <!-- ── 5. LEMBAR PENGESAHAN (APPROVAL MATRIX) ── -->
  <div class="signature-section">
    <div class="sig-meta">
      <div class="note-title">Catatan Pengesahan Laporan:</div>
      <p>1. Data pergerakan karton masuk dan keluar bersumber langsung dari catatan operasional real-time Gudang Mon-FG, termasuk lampiran Buku Mutasi Karton.</p>
      <p>2. Selisih antara kolom "Sisa Sistem" (Masuk - Keluar) dan "Fisik Rak" wajib ditelusuri melalui lampiran mutasi sebelum dokumen disahkan.</p>
      <p>3. Koreksi atau pembatalan input karton hanya dapat dilakukan Admin dan tercatat pada kolom Status Koreksi beserta audit log sistem.</p>
      <p>4. Dilarang melakukan perubahan data secara manual tanpa otorisasi Supervisor Gudang &amp; Factory Manager.</p>
      <p>5. Validasi Dokumen: <strong style="font-family:Consolas, monospace;color:#0f2744">${noFormulir}</strong></p>
    </div>

    <div class="sig-boxes">
      <div class="sig-card">
        <div class="sig-role">Dibuat Oleh:</div>
        <div class="sig-date">Tgl: ${printDate}</div>
        <div class="sig-line"></div>
        <div class="sig-name">${currentUser.value ? (currentUser.value.full_name || currentUser.value.username) : "Warehouse Admin"}</div>
        <div style="font-size:7.5px;color:#64748b">Warehouse Administrator</div>
      </div>

      <div class="sig-card">
        <div class="sig-role">Diperiksa Oleh:</div>
        <div class="sig-date">Tgl: .................................</div>
        <div class="sig-line"></div>
        <div class="sig-name">( ..................................... )</div>
        <div style="font-size:7.5px;color:#64748b">Supervisor  &amp; Finishing</div>
      </div>

      <div class="sig-card">
        <div class="sig-role">Disetujui Oleh:</div>
        <div class="sig-date">Tgl: .................................</div>
        <div class="sig-line"></div>
        <div class="sig-name">( ..................................... )</div>
        <div style="font-size:7.5px;color:#64748b">Factory / Departeman Head</div>
      </div>
    </div>
  </div>

  <script>
    window.onload = function() { 
      setTimeout(function() {
        window.print();
      }, 300);
    };
  <\/script>
</body>
</html>`;

      printWin.document.write(html);
      printWin.document.close();
    };

    // --- LOGIKA PENGELOMPOKAN SUB-TAB ADMIN V6 ---
    const todayStr = computed(() => getLocalDateStr());

    // Helper untuk mengecek apakah PO sudah Shipped
    const isShippedPO = (po) => {
      if (!po.status) return false;
      const statusLower = po.status.toLowerCase();
      return statusLower.includes("shipped");
    };

    // Helper kecil untuk mendapatkan tanggal acuan shipment (Revisi / Ex-Fty)
    const getEffectiveShipmentDate = (po) => {
      const d = po.revised_ex_fty_date || po.ex_fty_date;
      return d ? d.split("T")[0] : null;
    };

    const normalizeBuyerName = (buyer) => {
      const name = typeof buyer === "string" ? buyer : buyer?.name;
      return String(name || "").trim().toLocaleLowerCase("id-ID");
    };

    // Tanggal PO dikonfirmasi Done Shipment (prioritas: shipped_at dari DB -> updated_at -> fallback local -> tanggal shipment)
    const getShippedDateStr = (po) => {
      if (po.shipped_at) return getLocalDateStr(po.shipped_at);
      if (po.updated_at) return getLocalDateStr(po.updated_at);
      const localMap = loadLocalShippedDates();
      if (localMap[po.id]) return localMap[po.id];
      return getEffectiveShipmentDate(po);
    };

    // 1. ACTIVE
    const activePOsList = computed(() => {
      return items.value.filter((po) => {
        if (isShippedPO(po) || po.status === "Archived") return false;
        const shipDate = getEffectiveShipmentDate(po);
        if (!shipDate) return true;
        return shipDate >= todayStr.value;
      });
    });

    // 2. OVERDUE
    const overduePOsList = computed(() => {
      return items.value.filter((po) => {
        if (isShippedPO(po) || po.status === "Archived") return false;
        const shipDate = getEffectiveShipmentDate(po);
        if (!shipDate) return false;
        return shipDate < todayStr.value;
      });
    });

    // 3. SHIPPED (Hanya PO yang ditandai shipment HARI INI)
    const shippedPOsList = computed(() => {
      return items.value.filter((po) => {
        if (!isShippedPO(po)) return false;
        const shippedDate = getShippedDateStr(po);
        if (!shippedDate) return true;
        return shippedDate === todayStr.value;
      });
    });

    // 4. ARCHIVE (PO yang ditandai shipment kemarin/sebelumnya otomatis masuk Archive besok)
    const archivedPOsList = computed(() => {
      return items.value.filter((po) => {
        if (po.status === "Archived") return true;
        if (isShippedPO(po)) {
          const shippedDate = getShippedDateStr(po);
          return !!shippedDate && shippedDate < todayStr.value;
        }
        return false;
      });
    });

    // Badge counts untuk index.html & panel statistik
    const activePOsCount = computed(() => activePOsList.value.length);
    const overduePOsCount = computed(() => overduePOsList.value.length);
    const shippedPOsCount = computed(() => shippedPOsList.value.length);
    const archivedPOsCount = computed(() => archivedPOsList.value.length);
    const totalOutCartons = computed(() =>
      items.value.reduce((sum, po) => sum + (Number(po.qty_out) || 0), 0),
    );
    const shippedTodayCount = computed(
      () => stats.value.shipped_today_count ?? shippedPOsCount.value,
    );

    const criticalPOs = computed(() =>
      items.value.filter((po) => isUrgentPO(po)),
    );

    // Dipakai BulkUploadModal buat nandain di preview kalau PO Number
    // yang mau diimport ternyata udah ada di database.
    const existingPoNumbers = computed(() =>
      items.value.map((po) => po.po_number),
    );

    // Filter PO berdasarkan Tab/Sub-Tab & Filter Interaktif (Search, Buyer, Status, Date)
    const filteredPOs = computed(() => {
      let sourceList = items.value;

      if (activeTab.value === "admin") {
        switch (adminSubTab.value) {
          case "overdue":
            sourceList = overduePOsList.value;
            break;
          case "shipped":
            sourceList = shippedPOsList.value;
            break;
          case "archive":
            sourceList = archivedPOsList.value;
            break;
          case "active":
          default:
            sourceList = activePOsList.value;
            break;
        }
      } else if (activeTab.value === "helper") {
        sourceList = [...activePOsList.value, ...overduePOsList.value];
      }

      return sourceList.filter((po) => {
        if (filterUrgentOnly.value) {
          if (!isUrgentPO(po)) return false;
        }
        if (
          selectedBuyerFilter.value &&
          normalizeBuyerName(po.buyer) !==
            normalizeBuyerName(selectedBuyerFilter.value)
        ) {
          return false;
        }
        if (
          selectedStatusFilter.value &&
          po.status !== selectedStatusFilter.value
        ) {
          return false;
        }
        // Filter shipment date within inclusive From–To range.
        const effectiveDate = getEffectiveShipmentDate(po);
        if (selectedDateFromFilter.value || selectedDateToFilter.value) {
          if (!effectiveDate) return false;
          if (
            selectedDateFromFilter.value &&
            effectiveDate < selectedDateFromFilter.value
          ) {
            return false;
          }
          if (
            selectedDateToFilter.value &&
            effectiveDate > selectedDateToFilter.value
          ) {
            return false;
          }
        }
        if (searchQuery.value) {
          const q = searchQuery.value.toLowerCase();
          const matchPO =
            po.po_number && po.po_number.toLowerCase().includes(q);
          const matchStyle =
            po.style_code && po.style_code.toLowerCase().includes(q);
          const matchBuyer = po.buyer && po.buyer.toLowerCase().includes(q);
          const matchInspector =
            (po.inspection_internal_by &&
              po.inspection_internal_by.toLowerCase().includes(q)) ||
            (po.inspection_external_by &&
              po.inspection_external_by.toLowerCase().includes(q));
          const matchColor =
            po.colors &&
            po.colors.some((c) => c.color_code.toLowerCase().includes(q));
          return (
            matchPO || matchStyle || matchBuyer || matchInspector || matchColor
          );
        }
        return true;
      });
    });

    const hasActiveFilters = computed(
      () =>
        !!(
          searchQuery.value ||
          selectedBuyerFilter.value ||
          selectedStatusFilter.value ||
          selectedDateFromFilter.value ||
          selectedDateToFilter.value ||
          filterUrgentOnly.value
        ),
    );

    return {
      currentUser,
      isAdmin,
      showLoginModal,
      showUserModal,
      showAuditTrailModal,

      // -- RETURN STATE & FUNGSI BULK UPLOAD PO --
      showBulkUploadModal,
      existingPoNumbers,

      // -- RETURN STATE & FUNGSI V6 --
      showPoDrawer,
      showCartonInModal,
      showCartonOutModal,
      showCartonSummaryModal,
      cartonSummaryMode,
      showCriticalModal,
      showQtyVerifyModal,
      selectedQtyVerifyItem,
      selectedQtyVerifyPO,
      selectedPO,
      openPoDrawer,
      openCartonInModal,
      openCartonOutModal,
      openCartonSummary,
      openPoFromSummary,
      handleUrgentCardClick,
      openCriticalDrawerFromModal,
      openQtyVerifyModal,
      openDetailFromVerifyModal,
      openEditFromVerifyModal,
      saveFinalQtyFromVerify,
      fetchData, // Diekspos agar bisa di-call dari modal sukses

      logout,
      onLoginSuccess,
      isDarkMode,
      activeTab,
      adminSubTab,
      activePOsCount,
      overduePOsCount,
      shippedPOsCount,
      archivedPOsCount,
      totalOutCartons,
      shippedTodayCount,
      isLoading,
      items,
      qtyVerifications,
      buyers,
      stats,
      searchQuery,
      selectedBuyerFilter,
      selectedStatusFilter,
      selectedDateFromFilter,
      selectedDateToFilter,
      filterUrgentOnly,
      message,
      showPlacementModal,
      showEditModal,
      showInspectionModal,
      showLogoModal,
      activePO,
      activeColor,
      form,
      editForm,
      inspectionForm,
      placementForm,
      toggleTheme,
      resetFilters,
      submitPO,
      openEditModal,
      saveEditPO,
      openInspectionModalForPO,
      handleStatusChange,
      submitInspection,
      updateStatus,
      confirmDoneShipment,
      openUpdateLogoPrompt,
      deletePO,
      openPlacementModal,
      savePlacement,
      submitQtyVerificationRequest,
      resolveQtyVerification,
      acknowledgeQtyVerification,
      openVerificationTarget,
      exportToExcel,
      printReport,
      criticalPOs,
      filteredPOs,
      hasActiveFilters,
    };
  },
});

app.mount("#app");
