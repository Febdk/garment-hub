export default {
  name: "StatsCards",
  props: {
    stats: { type: Object, required: true },
    criticalCount: { type: Number, required: true },
    totalOutCartons: { type: Number, default: 0 },
    shippedTodayCount: { type: Number, default: 0 },
  },
  emits: ["toggle-urgent", "open-summary"],
  template: `
    <section class="stats-grid grid grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4" aria-label="Ringkasan operasional">
      <article class="metric-card">
        <div class="metric-card__icon metric-card__icon--blue" aria-hidden="true">
          <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
          </svg>
        </div>
        <div class="metric-card__content">
          <p class="metric-card__label">Total PO Terdaftar</p>
          <strong class="metric-card__value">{{ stats.total_po || 0 }}</strong>
          <span class="metric-card__hint">Tercatat di sistem</span>
        </div>
      </article>

      <button type="button" @click="$emit('open-summary', 'in')" class="metric-card" aria-label="Lihat ringkasan karton masuk PA4">
        <div class="metric-card__icon metric-card__icon--indigo" aria-hidden="true">
          <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
          </svg>
        </div>
        <div class="metric-card__content">
          <p class="metric-card__label">Karton Masuk PA4</p>
          <strong class="metric-card__value">{{ stats.total_actual_cartons || 0 }}</strong>
          <span class="metric-card__hint">dari {{ stats.total_target_cartons || 0 }} target</span>
        </div>
      </button>

      <button type="button" @click="$emit('open-summary', 'out')" class="metric-card" aria-label="Lihat ringkasan karton keluar PA4">
        <div class="metric-card__icon metric-card__icon--amber" aria-hidden="true">
          <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 8l4 4m0 0l-4 4m4-4H3" />
          </svg>
        </div>
        <div class="metric-card__content">
          <p class="metric-card__label">Karton Keluar PA4</p>
          <strong class="metric-card__value">{{ stats.total_out_cartons ?? totalOutCartons }}</strong>
          <span class="metric-card__hint">Ke Finishing (PA3)</span>
        </div>
      </button>

      <article class="metric-card">
        <div class="metric-card__icon metric-card__icon--green" aria-hidden="true">
          <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        </div>
        <div class="metric-card__content">
          <p class="metric-card__label">PO Ready to Ship</p>
          <strong class="metric-card__value metric-card__value--green">{{ stats.ready_to_ship || 0 }}</strong>
          <span class="metric-card__hint">{{ shippedTodayCount > 0 ? shippedTodayCount + ' shipped hari ini' : 'Siap konfirmasi helper' }}</span>
        </div>
      </article>

      <button type="button" @click="$emit('toggle-urgent')" class="metric-card metric-card--urgent col-span-2 lg:col-span-1" :aria-label="'Tampilkan ' + criticalCount + ' PO urgent'">
        <div class="metric-card__icon metric-card__icon--red" aria-hidden="true">
          <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
        </div>
        <div class="metric-card__content">
          <p class="metric-card__label metric-card__label--red">Perlu perhatian</p>
          <strong class="metric-card__value metric-card__value--red">{{ criticalCount }}</strong>
          <span class="metric-card__hint">H-2 / proses inspeksi</span>
        </div>
      </button>
    </section>
  `,
};
