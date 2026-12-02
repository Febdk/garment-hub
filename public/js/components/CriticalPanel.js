import {
  formatDateTime,
  getStatusBadge,
  getUrgencyBadgeText,
} from "../utils.js";

export default {
  name: "CriticalPanel",
  props: {
    criticalPos: { type: Array, required: true },
    filterUrgentOnly: { type: Boolean, required: true },
  },
  emits: ["toggle-urgent", "open-drawer"],
  setup() {
    return { formatDateTime, getStatusBadge, getUrgencyBadgeText };
  },
  template: `
    <section
      v-if="criticalPos.length > 0"
      class="critical-panel urgent-panel"
      aria-labelledby="urgent-title"
    >
      <div class="urgent-panel__head">
        <div class="urgent-panel__title-wrap">
          <span class="urgent-panel__icon" aria-hidden="true">
            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
          </span>
          <div>
            <h3 id="urgent-title" class="urgent-panel__title">Perlu perhatian</h3>
            <p class="urgent-panel__subtitle">{{ criticalPos.length }} PO mendekati shipment atau dalam inspeksi</p>
          </div>
        </div>
        <button
          type="button"
          @click="$emit('toggle-urgent')"
          class="urgent-panel__filter"
          :class="{ 'is-active': filterUrgentOnly }"
          :aria-pressed="filterUrgentOnly"
        >
          {{ filterUrgentOnly ? 'Tampilkan semua' : 'Filter urgent' }}
        </button>
      </div>

      <ul class="urgent-list">
        <li v-for="cpo in criticalPos" :key="'crit-' + cpo.id">
          <button type="button" class="urgent-item" @click="$emit('open-drawer', cpo)">
            <span class="urgent-item__main">
              <strong>{{ cpo.po_number }}</strong>
              <span>{{ cpo.style_code }}</span>
            </span>
            <span class="urgent-item__meta">
              <span :class="getStatusBadge(cpo.status)" class="urgent-item__status">{{ cpo.status }}</span>
              <span class="urgent-item__urgency">{{ getUrgencyBadgeText(cpo) }}</span>
            </span>
          </button>
        </li>
      </ul>
    </section>
  `,
};
