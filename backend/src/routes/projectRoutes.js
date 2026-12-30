const express = require('express');
const { body } = require('express-validator');
const validate = require('../middleware/validate');
const { protect } = require('../middleware/auth');
const {
  listProjects,
  getProjectById,
  createProject,
  updateProject,
  deleteProject,
  addProjectMember,
  removeProjectMember,
} = require('../controllers/projectController');

const router = express.Router();

router.use(protect);

router.get('/', listProjects);

router.post(
  '/',
  [
    body('name').trim().notEmpty().withMessage('Project name is required').isLength({ max: 120 }),
    body('status').optional().isIn(['planning', 'active', 'on_hold', 'completed', 'archived']),
    body('priority').optional().isIn(['low', 'medium', 'high', 'urgent']),
  ],
  validate,
  createProject
);

router.get('/:id', getProjectById);

router.put(
  '/:id',
  [
    body('name').optional().trim().notEmpty().withMessage('Project name cannot be empty').isLength({ max: 120 }),
    body('status').optional().isIn(['planning', 'active', 'on_hold', 'completed', 'archived']),
    body('priority').optional().isIn(['low', 'medium', 'high', 'urgent']),
  ],
  validate,
  updateProject
);

router.delete('/:id', deleteProject);

router.post(
  '/:id/members',
  [body('role').optional().isIn(['manager', 'member', 'viewer'])],
  validate,
  addProjectMember
);

router.delete('/:id/members/:memberId', removeProjectMember);

module.exports = router;
