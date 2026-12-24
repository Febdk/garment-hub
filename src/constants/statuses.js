const PO_STATUSES = Object.freeze([
  "Pending",
  "Inspection Internal",
  "Inspection External",
  "Ready to Ship",
  "Shipped / Exported",
  "Archived",
]);

const STATUS_SET = new Set(PO_STATUSES);

module.exports = { PO_STATUSES, STATUS_SET };