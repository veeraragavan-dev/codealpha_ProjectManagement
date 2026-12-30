const express = require('express');
const { body } = require('express-validator');
const validate = require('../middleware/validate');
const { protect } = require('../middleware/auth');
const {
  listTasks,
  getTaskById,
  createTask,
  updateTask,
  moveTask,
  deleteTask,
} = require('../controllers/taskController');
const { listCommentsByTask, createComment } = require('../controllers/commentController');

const router = express.Router();

router.use(protect);

router.get('/', listTasks);

router.post(
  '/',
  [
    body('title').trim().notEmpty().withMessage('Task title is required').isLength({ max: 160 }),
    body('project').notEmpty().withMessage('Project ID is required'),
    body('priority').optional().isIn(['low', 'medium', 'high', 'urgent']),
    body('status').optional().isIn(['todo', 'in_progress', 'review', 'completed']),
  ],
  validate,
  createTask
);

router.get('/:id', getTaskById);

router.put(
  '/:id',
  [
    body('title').optional().trim().notEmpty().withMessage('Task title cannot be empty').isLength({ max: 160 }),
    body('priority').optional().isIn(['low', 'medium', 'high', 'urgent']),
    body('status').optional().isIn(['todo', 'in_progress', 'review', 'completed']),
  ],
  validate,
  updateTask
);

router.patch(
  '/:id/move',
  [
    body('status').isIn(['todo', 'in_progress', 'review', 'completed']).withMessage('Invalid task status'),
    body('order').optional().isNumeric(),
  ],
  validate,
  moveTask
);

router.delete('/:id', deleteTask);

// Task comments nested routes
router.get('/:taskId/comments', listCommentsByTask);
router.post(
  '/:taskId/comments',
  [body('content').trim().notEmpty().withMessage('Comment content is required').isLength({ max: 2000 })],
  validate,
  createComment
);

module.exports = router;
