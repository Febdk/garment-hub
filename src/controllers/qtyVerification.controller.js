const qtyVerificationService = require("../services/qtyVerification.service");
const {
  validateRequest,
  validateResolve,
  validateVerificationId,
} = require("../validators/qtyVerification.validator");

async function list(req, res) {
  res.json(await qtyVerificationService.listOpen());
}

async function request(req, res) {
  const payload = validateRequest(req.body || {});
  res.json(
    await qtyVerificationService.requestVerification(payload, req.user),
  );
}

async function resolve(req, res) {
  const id = validateVerificationId(req.params.id);
  const payload = validateResolve(req.body || {});
  res.json(
    await qtyVerificationService.resolveVerification(id, payload, req.user),
  );
}

async function acknowledge(req, res) {
  const id = validateVerificationId(req.params.id);
  res.json(await qtyVerificationService.acknowledgeVerification(id, req.user));
}

module.exports = { list, request, resolve, acknowledge };