export default {
  name: "HeaderBar",
  props: {
    isDarkMode: { type: Boolean, required: true },
    activeTab: { type: String, required: true },
    currentUser: { type: Object, default: null },
    isAdmin: { type: Boolean, default: false },
  },
  emits: [
    "toggle-theme",
    "open-logo",
    "open-user-modal",
    "open-audit-trail",
    "logout",
    "update:activeTab",
  ],
  setup(props, { emit }) {
    const { ref } = Vue;
    const isMenuOpen = ref(false);

    const switchTab = (tab) => {
      emit("update:activeTab", tab);
      isMenuOpen.value = false;
    };

    const handleAction = (event) => {
      emit(event);
      isMenuOpen.value = false;
    };

    return {
      isMenuOpen,
      switchTab,
      handleAction,
    };
  },
  template: `
    <header class="app-header sticky top-0 z-30">
      <div class="app-header__inner">
        <!-- Brand Lockup -->
        <div class="brand-lockup">
          <div class="brand-mark" aria-hidden="true">
            <img src="./asset/mon-fg-icon.webp" alt="Mon-FG" class="w-full h-full object-cover rounded-[inherit]" />
          </div>
          <div class="brand-copy">
            <div class="brand-name">Mon-FG</div>
            <div class="brand-subtitle hidden sm:block">Manajemen Gudang PA3</div>
          </div>
        </div>

        <!-- DESKTOP TOOLBAR (md ke atas) -->
        <div class="header-toolbar hidden md:flex">
          <div v-if="currentUser" class="session-badge">
            <span class="session-dot" aria-hidden="true"></span>
            <span class="session-name">{{ currentUser.full_name || currentUser.username }}</span>
            <span class="role-badge">{{ isAdmin ? 'ADMIN' : 'HELPER' }}</span>
          </div>

          <div v-if="isAdmin" class="role-switcher" role="tablist" aria-label="Pilih workspace">
            <button type="button" role="tab" :aria-selected="activeTab === 'helper'" @click="$emit('update:activeTab', 'helper')" :class="['role-tab', { 'is-active': activeTab === 'helper' }]">
              Helper workspace
            </button>
            <button type="button" role="tab" :aria-selected="activeTab === 'admin'" @click="$emit('update:activeTab', 'admin')" :class="['role-tab', { 'is-active': activeTab === 'admin' }]">
              Admin console
            </button>
          </div>
          <div v-else class="workspace-label">Helper workspace</div>

          <button v-if="isAdmin" type="button" @click="$emit('open-user-modal')" class="header-action header-action--primary" title="Manajemen akun">
            <svg class="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
            <span class="header-action__label">Akun</span>
          </button>
          <button v-if="isAdmin" type="button" @click="$emit('open-audit-trail')" class="header-action" title="Audit log">
            <svg class="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01" />
            </svg>
            <span class="header-action__label">Audit</span>
          </button>
          <button v-if="isAdmin" type="button" @click="$emit('open-logo')" class="header-action" title="Logo buyer">
            <svg class="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
            <span class="header-action__label">Logo</span>
          </button>
          <button type="button" @click="$emit('toggle-theme')" class="header-icon-button" :aria-label="isDarkMode ? 'Gunakan light mode' : 'Gunakan dark mode'" :title="isDarkMode ? 'Light mode' : 'Dark mode'">
            <svg v-if="isDarkMode" class="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" />
            </svg>
            <svg v-else class="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />
            </svg>
          </button>
          <button type="button" @click="$emit('logout')" class="header-action header-action--danger" title="Keluar sistem">
            <svg class="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
            </svg>
            <span class="header-action__label">Keluar</span>
          </button>
        </div>

        <!-- MOBILE BAR (Ringkas di HP < md) -->
        <div class="flex items-center gap-2 md:hidden">
          <div v-if="currentUser" class="session-badge px-2 py-1 text-xs">
            <span class="session-dot" aria-hidden="true"></span>
            <span class="role-badge">{{ isAdmin ? (activeTab === 'admin' ? 'ADMIN' : 'HELPER') : 'HELPER' }}</span>
          </div>

          <button
            type="button"
            @click="isMenuOpen = !isMenuOpen"
            class="header-icon-button p-2 rounded-xl border border-ink-200 dark:border-ink-600 bg-paper-50 dark:bg-ink-800 text-ink-800 dark:text-ink-100 flex items-center justify-center min-w-[40px] min-h-[40px]"
            :aria-expanded="isMenuOpen"
            aria-label="Buka menu navigasi"
          >
            <svg v-if="!isMenuOpen" class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 6h16M4 12h16M4 18h16" />
            </svg>
            <svg v-else class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
      </div>

      <!-- MOBILE DROPDOWN / MENU DRAWER -->
      <transition
        enter-active-class="transition duration-200 ease-out"
        enter-from-class="opacity-0 -translate-y-2"
        leave-active-class="transition duration-150 ease-in"
        leave-to-class="opacity-0 -translate-y-2"
      >
        <div v-if="isMenuOpen" class="md:hidden border-t border-ink-200 dark:border-ink-700 bg-white dark:bg-ink-900 px-4 py-4 space-y-4 shadow-xl">
          <!-- Info User -->
          <div v-if="currentUser" class="flex items-center justify-between pb-3 border-b border-ink-100 dark:border-ink-800">
            <div>
              <p class="font-bold text-sm text-ink-900 dark:text-white">{{ currentUser.full_name || currentUser.username }}</p>
              <p class="text-xs text-ink-400 font-mono">Role: {{ currentUser.role || (isAdmin ? 'Admin' : 'Helper') }}</p>
            </div>
            <span class="role-badge">{{ isAdmin ? 'ADMIN' : 'HELPER' }}</span>
          </div>

          <!-- Switcher Workspace untuk Admin -->
          <div v-if="isAdmin" class="space-y-1.5">
            <p class="text-[10px] font-bold text-ink-400 uppercase tracking-wider">Pilih Workspace</p>
            <div class="grid grid-cols-2 gap-2">
              <button
                type="button"
                @click="switchTab('helper')"
                :class="['py-2 px-3 rounded-xl font-bold text-xs text-center border transition', activeTab === 'helper' ? 'bg-hazard-500 text-white border-hazard-600' : 'bg-paper-100 dark:bg-ink-800 text-ink-700 dark:text-ink-300 border-ink-200 dark:border-ink-700']"
              >
                Helper View
              </button>
              <button
                type="button"
                @click="switchTab('admin')"
                :class="['py-2 px-3 rounded-xl font-bold text-xs text-center border transition', activeTab === 'admin' ? 'bg-hazard-500 text-white border-hazard-600' : 'bg-paper-100 dark:bg-ink-800 text-ink-700 dark:text-ink-300 border-ink-200 dark:border-ink-700']"
              >
                Admin Console
              </button>
            </div>
          </div>

          <!-- Fitur Khusus Admin -->
          <div v-if="isAdmin" class="space-y-1.5 pt-1">
            <p class="text-[10px] font-bold text-ink-400 uppercase tracking-wider">Menu Admin</p>
            <div class="grid grid-cols-3 gap-2">
              <button
                type="button"
                @click="handleAction('open-user-modal')"
                class="flex flex-col items-center justify-center gap-1 p-2.5 rounded-xl border border-ink-200 dark:border-ink-700 bg-paper-50 dark:bg-ink-800 text-ink-800 dark:text-ink-200 text-xs font-semibold"
              >
                <svg class="w-4 h-4 text-hazard-600 dark:text-hazard-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
                <span>Akun</span>
              </button>
              <button
                type="button"
                @click="handleAction('open-audit-trail')"
                class="flex flex-col items-center justify-center gap-1 p-2.5 rounded-xl border border-ink-200 dark:border-ink-700 bg-paper-50 dark:bg-ink-800 text-ink-800 dark:text-ink-200 text-xs font-semibold"
              >
                <svg class="w-4 h-4 text-ink-600 dark:text-ink-300" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01" />
                </svg>
                <span>Audit</span>
              </button>
              <button
                type="button"
                @click="handleAction('open-logo')"
                class="flex flex-col items-center justify-center gap-1 p-2.5 rounded-xl border border-ink-200 dark:border-ink-700 bg-paper-50 dark:bg-ink-800 text-ink-800 dark:text-ink-200 text-xs font-semibold"
              >
                <svg class="w-4 h-4 text-ink-600 dark:text-ink-300" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
                <span>Logo</span>
              </button>
            </div>
          </div>

          <!-- Utilitas Sistem: Tema & Logout -->
          <div class="pt-2 border-t border-ink-100 dark:border-ink-800 flex items-center gap-2">
            <button
              type="button"
              @click="$emit('toggle-theme')"
              class="flex-1 py-2.5 px-3 rounded-xl border border-ink-200 dark:border-ink-700 bg-paper-100 dark:bg-ink-800 text-ink-800 dark:text-ink-100 text-xs font-semibold flex items-center justify-center gap-1.5"
            >
              <svg v-if="isDarkMode" class="w-4 h-4 text-amber-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" />
              </svg>
              <svg v-else class="w-4 h-4 text-ink-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />
              </svg>
              <span>{{ isDarkMode ? 'Mode Terang' : 'Mode Gelap' }}</span>
            </button>
            <button
              type="button"
              @click="handleAction('logout')"
              class="flex-1 py-2.5 px-3 rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 text-red-600 dark:text-red-400 text-xs font-bold flex items-center justify-center gap-1.5"
            >
              <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
              </svg>
              <span>Keluar</span>
            </button>
          </div>
        </div>
      </transition>
    </header>
  `,
};
