const { clean } = require("../utils/helpers");

function validateLoginPayload(body = {}) {
  return {
    username: clean(body.username),
    password: body.password,
  };
}

module.exports = { validateLoginPayload };