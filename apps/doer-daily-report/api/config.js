// GET /api/config — the questions and branching, so the page and the API share one source.
const { config } = require('../lib/report');

module.exports = function handler(req, res) {
  res.setHeader('Cache-Control', 'public, max-age=300');
  res.status(200).json(config);
};
