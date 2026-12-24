const { db } = require("../db/pool");

async function listBuyers(executor = db) {
  const [rows] = await executor.query(
    "SELECT buyer_name AS name, logo_url AS logo FROM buyers ORDER BY buyer_name ASC",
  );
  return rows;
}

async function findLogoByName(buyerName, executor = db) {
  const [rows] = await executor.query(
    "SELECT logo_url FROM buyers WHERE buyer_name = ?",
    [buyerName],
  );
  return rows.length > 0 ? rows[0].logo_url : null;
}

async function upsertLogo(buyerName, logoUrl, executor = db) {
  const [existing] = await executor.query(
    "SELECT id FROM buyers WHERE buyer_name = ?",
    [buyerName],
  );
  if (existing.length > 0) {
    await executor.query("UPDATE buyers SET logo_url = ? WHERE buyer_name = ?", [
      logoUrl,
      buyerName,
    ]);
    return;
  }
  await executor.query(
    "INSERT INTO buyers (buyer_name, logo_url, name) VALUES (?, ?, ?)",
    [buyerName, logoUrl, buyerName],
  );
}

async function listBuyerLogos(executor = db) {
  const [rows] = await executor.query(
    "SELECT buyer_name AS name, logo_url AS logo FROM buyers",
  );
  return rows;
}

module.exports = {
  listBuyers,
  findLogoByName,
  upsertLogo,
  listBuyerLogos,
};