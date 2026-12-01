export default {
  name: "StatsCards",
  props: {
    stats: { type: Object, required: true },
    criticalCount: { type: Number, required: true },
    totalOutCartons: { type: Number, default: 0 },
    shippedTodayCount: { type: Number, default: 0 },
  },
  emits: ["toggle-urgent"],
  template: `
    <section class="stats-grid grid grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4" aria-label="Ringkasan operasional">
      <article class="metric-card">
        <div class="metric-card__icon metric-card__icon--blue" aria-hidden="true">PO</div>
        <div class="metric-card__content">
          <p class="metric-card__label">Total PO Terdaftar</p>
          <strong class="metric-card__value">{{ stats.total_po || 0 }}</strong>
          <span class="metric-card__hint">Tercatat di sistem</span>
        </div>
      </article>

      <article class="metric-card">
        <div class="metric-card__icon metric-card__icon--indigo" aria-hidden="true">IN</div>
        <div class="metric-card__content">
          <p class="metric-card__label">Karton Masuk PA4</p>
          <strong class="metric-card__value">{{ stats.total_actual_cartons || 0 }}</strong>
          <span class="metric-card__hint">dari {{ stats.total_target_cartons || 0 }} target</span>
        </div>
      </article>

      <article class="metric-card">
        <div class="metric-card__icon metric-card__icon--amber" aria-hidden="true">OUT</div>
        <div class="metric-card__content">
          <p class="metric-card__label">Karton Keluar PA4</p>
          <strong class="metric-card__value">{{ stats.total_out_cartons ?? totalOutCartons }}</strong>
          <span class="metric-card__hint">Ke Finishing (PA3)</span>
        </div>
      </article>

      <article class="metric-card">
        <div class="metric-card__icon metric-card__icon--green" aria-hidden="true">RT</div>
        <div class="metric-card__content">
          <p class="metric-card__label">PO Ready to Ship</p>
          <strong class="metric-card__value metric-card__value--green">{{ stats.ready_to_ship || 0 }}</strong>
          <span class="metric-card__hint">{{ shippedTodayCount > 0 ? shippedTodayCount + ' shipped hari ini' : 'Siap konfirmasi helper' }}</span>
        </div>
      </article>

      <button type="button" @click="$emit('toggle-urgent')" class="metric-card metric-card--urgent col-span-2 lg:col-span-1" :aria-label="'Tampilkan ' + criticalCount + ' PO urgent'">
        <div class="metric-card__icon metric-card__icon--red" aria-hidden="true">!</div>
        <div class="metric-card__content">
          <p class="metric-card__label metric-card__label--red">Perlu perhatian</p>
          <strong class="metric-card__value metric-card__value--red">{{ criticalCount }}</strong>
          <span class="metric-card__hint">H-2 / proses inspeksi</span>
        </div>
      </button>
    </section>
  `,
};
