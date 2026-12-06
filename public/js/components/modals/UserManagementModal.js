export default {
  name: "UserManagementModal",
  props: {
    show: Boolean,
  },
  emits: ["close"],
  data() {
    return {
      users: [],
      form: { username: "", password: "", role: "helper", full_name: "" },
      message: "",
      errorMsg: "",
    };
  },
  watch: {
    show(val) {
      if (val) this.fetchUsers();
    },
  },
  template: `
        <div v-if="show" class="fixed inset-0 bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-4 z-50">
            <div class="modal-panel bg-white dark:bg-ink-800 rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-ink-200 dark:border-ink-700 space-y-4 max-h-[85vh] flex flex-col">
                <div class="flex justify-between items-center pb-3 border-b border-slate-100 dark:border-slate-800">
                    <h3 class="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                        <span class="w-7 h-7 rounded-lg bg-blue-50 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400 inline-flex items-center justify-center">
                          <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
                          </svg>
                        </span>
                        <span>Manajemen Akun Internal &amp; Helper</span>
                    </h3>
                    <button type="button" @click="$emit('close')" class="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1.5 rounded-lg transition" aria-label="Tutup">
                      <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    </button>
                </div>

                <div v-if="message" class="p-2.5 bg-emerald-50 text-emerald-800 rounded-xl text-xs font-semibold">{{ message }}</div>
                <div v-if="errorMsg" class="p-2.5 bg-rose-50 text-rose-800 rounded-xl text-xs font-semibold">{{ errorMsg }}</div>

                <!-- Form Tambah Akun -->
                <form @submit.prevent="saveUser" class="bg-slate-50 dark:bg-slate-800/50 p-4 rounded-xl border border-slate-200 dark:border-slate-700 space-y-3">
                    <h4 class="text-xs font-bold uppercase text-slate-600 dark:text-slate-300">Tambah Akun Baru</h4>
                    <div class="grid grid-cols-2 gap-2">
                        <input type="text" v-model="form.full_name" required placeholder="Nama Lengkap" class="px-3 py-1.5 text-xs bg-white dark:bg-slate-800 border rounded-lg dark:text-white">
                        <input type="text" v-model="form.username" required placeholder="Username" class="px-3 py-1.5 text-xs bg-white dark:bg-slate-800 border rounded-lg dark:text-white">
                    </div>
                    <div class="grid grid-cols-2 gap-2">
                        <input type="text" v-model="form.password" required placeholder="Password Teks" class="px-3 py-1.5 text-xs bg-white dark:bg-slate-800 border rounded-lg dark:text-white">
                        <select v-model="form.role" class="px-3 py-1.5 text-xs bg-white dark:bg-slate-800 border rounded-lg dark:text-white">
                            <option value="helper">Helper Boy</option>
                            <option value="admin">Admin Record</option>
                        </select>
                    </div>
                    <button type="submit" class="w-full bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold py-2 rounded-lg transition">Simpan Akun Baru</button>
                </form>

                <!-- List User -->
                <div class="flex-1 overflow-y-auto space-y-2 pr-1">
                    <h4 class="text-xs font-bold uppercase text-slate-400">Daftar Akun Terdaftar</h4>
                    <div v-for="u in users" :key="u.id" class="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700 flex justify-between items-center text-xs">
                        <div>
                            <p class="font-bold text-slate-900 dark:text-white">{{ u.full_name }} <span class="text-[10px] px-1.5 py-0.5 rounded font-semibold" :class="u.role === 'admin' ? 'bg-indigo-100 text-indigo-700' : 'bg-slate-200 text-slate-700'">{{ u.role }}</span></p>
                            <p class="text-slate-400 text-[11px]">Username: <b>{{ u.username }}</b></p>
                        </div>
                        <button v-if="u.username !== 'admin'" type="button" @click="deleteUser(u.id)" class="text-rose-500 hover:text-rose-700 p-1.5 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 transition" title="Hapus akun" aria-label="Hapus akun">
                          <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                          </svg>
                        </button>
                    </div>
                </div>

                <button @click="$emit('close')" class="w-full bg-slate-900 dark:bg-slate-800 text-white py-2.5 rounded-xl text-xs font-bold">Tutup</button>
            </div>
        </div>
    `,
  methods: {
    async fetchUsers() {
      try {
        const token = localStorage.getItem("gcwh_token");
        const res = await fetch(
          "https://garment-hub-production-c0a6.up.railway.app/api/users",
          {
            headers: { Authorization: `Bearer ${token}` },
          },
        );
        if (res.ok) this.users = await res.json();
      } catch (err) {}
    },
    async saveUser() {
      try {
        const token = localStorage.getItem("gcwh_token");
        const res = await fetch(
          "https://garment-hub-production-c0a6.up.railway.app/api/users",
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify(this.form),
          },
        );
        const data = await res.json();
        if (res.ok) {
          this.message = data.message;
          this.form = {
            username: "",
            password: "",
            role: "helper",
            full_name: "",
          };
          this.fetchUsers();
          setTimeout(() => (this.message = ""), 3000);
        } else {
          this.errorMsg = data.error;
          setTimeout(() => (this.errorMsg = ""), 3000);
        }
      } catch (err) {}
    },
    async deleteUser(id) {
      if (confirm("Yakin ingin menghapus akun ini?")) {
        const token = localStorage.getItem("gcwh_token");
        const res = await fetch(
          `https://garment-hub-production-c0a6.up.railway.app/api/users/${id}`,
          {
            method: "DELETE",
            headers: { Authorization: `Bearer ${token}` },
          },
        );
        if (res.ok) this.fetchUsers();
      }
    },
  },
};
