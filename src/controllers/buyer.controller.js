const buyerService = require("../services/buyer.service");
const { validateBuyerLogo } = require("../validators/buyer.validator");

async function listBuyers(req, res) {
  res.json(await buyerService.listBuyers());
}

async function updateBuyerLogo(req, res) {
  const payload = validateBuyerLogo(req.body || {});
  res.json(await buyerService.updateBuyerLogo(payload, req.user));
}

module.exports = { listBuyers, updateBuyerLogo };