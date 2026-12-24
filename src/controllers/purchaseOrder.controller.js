const purchaseOrderService = require("../services/purchaseOrder.service");
const {
  validateCreatePO,
  validateBulkCreatePO,
  validateEditPO,
  validateStatusUpdate,
  validatePlacement,
  validatePoId,
  validateBulkIds,
  validateBulkStatus,
} = require("../validators/purchaseOrder.validator");

async function getData(req, res) {
  res.json(await purchaseOrderService.getAllPOs());
}

async function getStats(req, res) {
  res.json(await purchaseOrderService.getStats());
}

async function createPO(req, res) {
  const payload = validateCreatePO(req.body || {});
  res.json(await purchaseOrderService.createPO(payload, req.user));
}

async function bulkCreatePO(req, res) {
  const rows = validateBulkCreatePO(req.body || {});
  res.json(await purchaseOrderService.bulkCreatePO(rows, req.user));
}

async function editPO(req, res) {
  const id = validatePoId(req.params.id);
  const payload = validateEditPO(req.body || {});
  res.json(await purchaseOrderService.editPO(id, payload, req.user));
}

async function updateStatus(req, res) {
  const id = validatePoId(req.params.id);
  const payload = validateStatusUpdate(req.body || {});
  res.json(await purchaseOrderService.updateStatus(id, payload, req.user));
}

async function updateColorPlacement(req, res) {
  const payload = validatePlacement(req.body || {});
  res.json(
    await purchaseOrderService.updateColorPlacement(payload, req.user),
  );
}

async function deletePO(req, res) {
  const id = validatePoId(req.params.id);
  res.json(await purchaseOrderService.deletePO(id, req.user));
}

async function bulkUpdateStatus(req, res) {
  const payload = validateBulkStatus(req.body || {});
  res.json(
    await purchaseOrderService.bulkUpdateStatus(
      payload.ids,
      payload.status,
      req.user,
    ),
  );
}

async function bulkDeletePOs(req, res) {
  const ids = validateBulkIds(req.body || {}, "PO untuk dihapus");
  res.json(await purchaseOrderService.bulkDeletePOs(ids, req.user));
}

module.exports = {
  getData,
  getStats,
  createPO,
  bulkCreatePO,
  editPO,
  updateStatus,
  updateColorPlacement,
  deletePO,
  bulkUpdateStatus,
  bulkDeletePOs,
};