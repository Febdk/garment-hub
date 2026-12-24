const bcrypt = require("bcryptjs");
const env = require("../../config/env");
const { db } = require("../pool");
const userRepository = require("../../repositories/userRepository");

async function seedDefaultAccounts(options = {}) {
  const database = options.database || db;
  const logger = options.logger || console;

  const hasUser = await userRepository.hasAnyUser(database);
  if (hasUser) return false;

  if (
    env.isProduction &&
    (!process.env.ADMIN_INITIAL_PASSWORD || !process.env.HELPER_INITIAL_PASSWORD)
  ) {
    logger.warn(
      "ADMIN_INITIAL_PASSWORD/HELPER_INITIAL_PASSWORD belum diatur; akun awal memakai password fallback. Segera ubah setelah login.",
    );
  }

  const adminHash = await bcrypt.hash(env.seed.adminPassword, 12);
  const helperHash = await bcrypt.hash(env.seed.helperPassword, 12);
  await userRepository.insertDefaultUsers(adminHash, helperHash, database);
  logger.log("Akun default berhasil dibuat.");
  return true;
}

module.exports = seedDefaultAccounts;