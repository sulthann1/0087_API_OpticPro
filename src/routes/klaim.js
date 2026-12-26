const router = require('express').Router();
const ctl = require('../controllers/klaimController');
const { authenticate, requireRole } = require('../middleware/auth');

router.use(authenticate);
router.get('/', ctl.list); // ADMIN: semua; CUSTOMER: milik sendiri
router.get('/:id', ctl.get);
router.post('/', requireRole('CUSTOMER'), ctl.create);
router.put('/:id', requireRole('CUSTOMER'), ctl.update);
router.patch('/:id/status', requireRole('ADMIN'), ctl.status);
router.delete('/:id', ctl.remove);

module.exports = router;