const express = require('express');
const { body } = require('express-validator');
const validate = require('../middleware/validate');
const { protect } = require('../middleware/auth');
const { listUsers, getUserById, updateProfile } = require('../controllers/userController');

const router = express.Router();

router.use(protect);

router.get('/', listUsers);
router.put(
  '/me',
  [
    body('name').optional().trim().notEmpty().withMessage('Name cannot be empty').isLength({ max: 80 }),
    body('jobTitle').optional().trim().isLength({ max: 80 }),
    body('department').optional().trim().isLength({ max: 80 }),
    body('bio').optional().trim().isLength({ max: 400 }),
    body('themePreference').optional().isIn(['light', 'dark', 'system']),
  ],
  validate,
  updateProfile
);
router.get('/:id', getUserById);

module.exports = router;
