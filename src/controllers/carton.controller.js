const cartonService = require("../services/carton.service");
const {
  validateCartonIn,
  validateCartonOut,
  validateMovementId,
  validateMovementCorrection,
  validateCartonTransfer,
  validateVoidReason,
  validateLedgerFilters,
} = require("../validators/carton.validator");

async function recordIn(req, res) {
  const payload = validateCartonIn(req.body || {});
  res.json(await cartonService.recordIn(payload, req.user));
}

async function recordOut(req, res) {
  const payload = validateCartonOut(req.body || {});
  res.json(await cartonService.recordOut(payload, req.user));
}

async function getMovements(req, res) {
  res.json(await cartonService.getMovements(req.params.id));
}

async function transferCartons(req, res) {
  const payload = validateCartonTransfer(req.body || {});
  res.json(await cartonService.transferCartons(payload, req.user));
}

async function correctMovement(req, res) {
  const movementId = validateMovementId(req.params.id);
  const payload = validateMovementCorrection(req.body || {});
  res.json(await cartonService.correctMovement(movementId, payload, req.user));
}

async function voidMovement(req, res) {
  const movementId = validateMovementId(req.params.id);
  const reason = validateVoidReason(req.body || {});
  res.json(await cartonService.voidMovement(movementId, reason, req.user));
}

async function getLedger(req, res) {
  const filters = validateLedgerFilters(req.query || {});
  res.json(await cartonService.getLedger(filters));
}

module.exports = {
  recordIn,
  recordOut,
  getMovements,
  transferCartons,
  correctMovement,
  voidMovement,
  getLedger,
};