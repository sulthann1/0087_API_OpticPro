const dashboard = require('../services/dashboardService');
const { ok } = require('../utils/response');
const wrap = require('../utils/asyncHandler');

exports.ringkasan = wrap(async (_req, res) => ok(res, await dashboard.ringkasan()));