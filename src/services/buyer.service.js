const buyerRepository = require("../repositories/buyerRepository");
const auditService = require("./audit.service");

async function listBuyers() {
  return buyerRepository.listBuyers();
}

async function updateBuyerLogo({ buyer_name, logo_url }, user) {
  await buyerRepository.upsertLogo(buyer_name, logo_url);
  await auditService.recordLog(
    user.username,
    "UPDATE_LOGO",
    `Memperbarui logo untuk buyer ${buyer_name}`,
  );
  return {
    message: "Logo Buyer berhasil diperbarui!",
    buyer: { name: buyer_name, logo: logo_url },
  };
}

module.exports = { listBuyers, updateBuyerLogo };