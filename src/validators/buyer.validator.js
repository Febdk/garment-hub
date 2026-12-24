const { optionalText, requireText } = require("./common");

function validateBuyerLogo(body = {}) {
  return {
    buyer_name: requireText(body.buyer_name, "Nama buyer"),
    logo_url: optionalText(body.logo_url),
  };
}

module.exports = { validateBuyerLogo };