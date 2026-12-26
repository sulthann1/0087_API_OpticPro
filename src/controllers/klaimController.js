const klaim = require('../services/klaimService');
const { ok } = require('../utils/response');
const wrap = require('../utils/asyncHandler');
const { parseId, parsePaging } = require('../utils/params');

exports.list = wrap(async (req, res) =>
  ok(res, await klaim.list(req.user, { q: req.query.q, status: req.query.status, ...parsePaging(req.query) })));
exports.get = wrap(async (req, res) => ok(res, await klaim.getById(req.user, parseId(req.params.id))));
exports.create = wrap(async (req, res) => ok(res, await klaim.create(req.user, req.body || {}), 'Klaim diajukan', 201));
exports.update = wrap(async (req, res) =>
  ok(res, await klaim.update(req.user, parseId(req.params.id), req.body || {}), 'Klaim diperbarui'));
exports.status = wrap(async (req, res) => ok(res, await klaim.changeStatus(parseId(req.params.id), req.body || {}), 'Status diperbarui'));
exports.remove = wrap(async (req, res) => {
  await klaim.remove(req.user, parseId(req.params.id));
  ok(res, null, 'Klaim dihapus');
});