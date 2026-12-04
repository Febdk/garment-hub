import { getBuyerBadgeClass, getStatusBadge, isUrgentPO } from "../utils.js";

export default {
  name: "PoCard",
  props: {
    po: { type: Object, required: true },
    qtyVerifications: { type: Array, default: () => [] },
  },
  emits: ["open-drawer"],
  setup(props) {
    const { computed } = Vue;
    const formatDateOnly = (val) => {
      if (!val) return "-";
      return val.split("T")[0];
    };

    const poQtyBadge = computed(() => {
      const items = (props.qtyVerifications || []).filter(
        (v) => v.po_id === props.po.id,
      );
      if (items.some((v) => v.status === "updated_by_admin")) {
        return { label: "Qty Diperbarui", type: "updated" };
      }
      if (items.some((v) => v.status === "pending_admin")) {
        return { label: "Cek Qty Admin", type: "pending" };
      }
      return null;
    });

    const overTargetCount = computed(() => {
      if (!props.po?.colors) return 0;
      return props.po.colors.reduce((sum, c) => {
        const diff = (Number(c.carton_qty) || 0) - (Number(c.total_qty) || 0);
        return diff > 0 ? sum + diff : sum;
      }, 0);
    });

    const getGlobalRack = (po) => {
      if (!po.colors || po.colors.length === 0) return "BELUM SET";
      const racks = po.colors
        .map((c) => c.rack_location)
        .filter(
          (r) => r && r.trim() !== "" && r.trim().toUpperCase() !== "BELUM SET",
        );
      if (racks.length === 0) return "BELUM SET";
      return [...new Set(racks)].join(", ");
    };

    return { getBuyerBadgeClass, getStatusBadge, isUrgentPO, getGlobalRack, formatDateOnly, poQtyBadge, overTargetCount };
  },
  template: `
    <article
      class="po-card"
      :class="{ 'po-card--urgent': isUrgentPO(po), 'po-card--over': overTargetCount > 0 }"
      @click="$emit('open-drawer', po)"
      @keydown.enter="$emit('open-drawer', po)"
      @keydown.space.prevent="$emit('open-drawer', po)"
      tabindex="0"
      role="button"
      :aria-label="'Detail PO ' + po.po_number + ', ' + po.buyer"
    >
      <div class="po-card__top">
        <div class="po-card__identity">
          <div class="po-card__buyer-line">
            <img v-if="po.buyer_logo" :src="po.buyer_logo" :alt="po.buyer" class="po-card__logo" @error="$event.target.style.display='none'" />
            <span :class="getBuyerBadgeClass(po.buyer)" class="text-[10px] font-mono font-bold">{{ po.buyer }}</span>
            <span
              v-if="overTargetCount > 0"
              class="px-1.5 py-0.5 rounded text-[9px] font-mono font-bold bg-rose-600 text-white"
            >
              OVER +{{ overTargetCount }}
            </span>
            <span
              v-if="poQtyBadge"
              class="px-1.5 py-0.5 rounded text-[9px] font-mono font-bold"
              :class="poQtyBadge.type === 'updated' ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300' : 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'"
            >
              {{ poQtyBadge.label }}
            </span>
          </div>
          <h3 class="po-card__number">{{ po.po_number }}</h3>
          <p class="po-card__style">Style <strong>{{ po.style_code }}</strong></p>
        </div>
        <span :class="getStatusBadge(po.status)" class="po-card__status">{{ po.status }}</span>
      </div>

      <div class="po-card__facts">
        <div class="po-card__fact">
          <span class="po-card__label">Ex-Fty / Shipment</span>
          <span v-if="po.revised_ex_fty_date" class="po-card__date-revised">
            <s>{{ formatDateOnly(po.ex_fty_date) }}</s>
            <strong>{{ formatDateOnly(po.revised_ex_fty_date) }}</strong>
          </span>
          <strong v-else class="po-card__value">{{ formatDateOnly(po.ex_fty_date) }}</strong>
        </div>
        <div class="po-card__fact">
          <span class="po-card__label">Breakdown warna</span>
          <strong class="po-card__value">{{ po.colors ? po.colors.length : 0 }} <span>warna</span></strong>
        </div>
        <div class="po-card__fact">
          <span class="po-card__label">Target karton</span>
          <strong class="po-card__value">{{ po.colors ? po.colors.reduce((sum, c) => sum + (Number(c.total_qty) || 0), 0) : 0 }} <span>karton</span></strong>
        </div>
      </div>

      <div class="po-card__rack">
        <span class="po-card__label">Lokasi rak</span>
        <strong :class="{ 'po-card__rack--unset': getGlobalRack(po) === 'BELUM SET' }">{{ getGlobalRack(po) }}</strong>
      </div>

      <div class="po-card__footer">
        <span class="inline-flex items-center gap-1.5" :class="{ 'text-emerald-600 dark:text-emerald-400 font-bold': po.status === 'Ready to Ship' }">
          <svg v-if="po.status === 'Ready to Ship'" class="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M5 13l4 4L19 7" />
          </svg>
          <span>{{ po.status === 'Ready to Ship' ? 'Siap Done Shipment' : (isUrgentPO(po) ? 'Perlu perhatian' : 'Detail PO & tracking') }}</span>
        </span>
        <svg class="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7" />
        </svg>
      </div>
    </article>
  `,
};
