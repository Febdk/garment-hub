import { STATUS_OPTIONS } from "../constants.js";

export default {
  name: "FilterToolbar",
  props: {
    search: { type: String, required: true },
    buyer: { type: String, required: true },
    status: { type: String, required: true },
    dateFrom: { type: String, default: "" },
    dateTo: { type: String, default: "" },
    buyers: { type: Array, required: true },
    showReset: { type: Boolean, required: true },
  },
  emits: [
    "update:search",
    "update:buyer",
    "update:status",
    "update:date-from",
    "update:date-to",
    "reset",
  ],
  setup(props) {
    const { ref, computed } = Vue;
    const isFilterExpanded = ref(false);

    const activeFilterCount = computed(() => {
      let count = 0;
      if (props.buyer) count++;
      if (props.status) count++;
      if (props.dateFrom) count++;
      if (props.dateTo) count++;
      return count;
    });

    return {
      STATUS_OPTIONS,
      isFilterExpanded,
      activeFilterCount,
    };
  },
  template: `
    <section class="filter-toolbar" aria-label="Filter purchase order">
      <!-- Search Input & Filter Dropdown Toggle -->
      <div class="flex items-center gap-2 w-full">
        <label class="search-field flex-1">
          <span class="sr-only">Cari purchase order</span>
          <svg class="search-field__icon" aria-hidden="true" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="m21 21-4.35-4.35m2.35-5.65a8 8 0 1 1-16 0 8 8 0 0 1 16 0Z" />
          </svg>
          <input
            type="search"
            :value="search"
            @input="$emit('update:search', $event.target.value)"
            placeholder="Cari PO, style, warna, rak..."
            autocomplete="off"
          />
        </label>

        <!-- Tombol Buka/Tutup Dropdown Filter -->
        <button
          type="button"
          @click="isFilterExpanded = !isFilterExpanded"
          :aria-expanded="isFilterExpanded"
          class="flex items-center gap-1.5 px-3 py-2.5 rounded-xl border border-ink-200 dark:border-ink-700 bg-paper-50 dark:bg-ink-800 text-ink-700 dark:text-ink-200 text-xs font-semibold shrink-0 min-h-[44px] hover:border-blue-400 transition-colors cursor-pointer"
          :class="{ 'border-blue-500 text-blue-600 dark:text-blue-400 font-bold bg-blue-50/70 dark:bg-blue-950/40': isFilterExpanded || activeFilterCount > 0 }"
          aria-label="Filter lanjutan"
        >
          <svg class="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" />
          </svg>
          <span class="hidden sm:inline">Filter</span>
          <span v-if="activeFilterCount > 0" class="inline-flex items-center justify-center w-4 h-4 rounded-full bg-blue-600 text-white text-[10px] font-bold">
            {{ activeFilterCount }}
          </span>
          <svg
            class="w-3.5 h-3.5 transition-transform duration-200"
            :class="{ 'rotate-180': isFilterExpanded }"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M19 9l-7 7-7-7" />
          </svg>
        </button>
      </div>

      <!-- Dropdown Filter Khusus (Muncul saat tombol Filter diklik) -->
      <div
        v-if="isFilterExpanded"
        class="filter-controls mt-3 pt-3 border-t border-blue-200/70 dark:border-blue-800/50"
      >
        <label class="filter-field">
          <span>Buyer</span>
          <select :value="buyer" @change="$emit('update:buyer', $event.target.value)">
            <option value="">Semua buyer ({{ buyers.length }})</option>
            <option v-for="b in buyers" :key="typeof b === 'string' ? b : b.name" :value="typeof b === 'string' ? b : b.name">{{ typeof b === 'string' ? b : b.name }}</option>
          </select>
        </label>

        <label class="filter-field">
          <span>Status</span>
          <select :value="status" @change="$emit('update:status', $event.target.value)">
            <option value="">Semua status</option>
            <option v-for="s in STATUS_OPTIONS" :key="s" :value="s">{{ s }}</option>
          </select>
        </label>

        <label class="filter-field">
          <span>Dari Tanggal</span>
          <input type="date" :value="dateFrom" @input="$emit('update:date-from', $event.target.value)" />
        </label>

        <label class="filter-field">
          <span>Sampai Tanggal</span>
          <input type="date" :value="dateTo" @input="$emit('update:date-to', $event.target.value)" />
        </label>

        <button v-if="showReset" type="button" @click="$emit('reset')" class="filter-reset">
          Reset filter
        </button>
      </div>
    </section>
  `,
};
