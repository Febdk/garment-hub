const { db, testConnection, closePool } = require("./pool");
const seedDefaultAccounts = require("./seeds/defaultAccounts");

async function main() {
  await testConnection(db);
  await seedDefaultAccounts({ database: db });
  console.log("Seed default selesai.");
}

main()
  .catch((err) => {
    console.error("Seed gagal:", err.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await closePool().catch(() => {});
  });