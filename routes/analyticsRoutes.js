const express = require('express');
const router = express.Router();
const WorkOrder = require('../models/WorkOrder');
const User = require('../models/User');
const Rating = require('../models/Rating');
const Location = require('../models/Location');
const { protect } = require('../middleware/authMiddleware');

// @desc    Get dashboard statistics
// @route   GET /api/analytics/stats
// @access  Private (Admin/Manager only)
router.get('/stats', protect, async (req, res) => {
  try {
    if (req.user.role === 'field_worker') {
      return res.status(403).json({ message: 'Access denied' });
    }

    const [
      totalOrders,
      completedOrders,
      pendingOrders,
      inProgressOrders,
      totalWorkers,
      activeWorkers,
      totalRevenue
    ] = await Promise.all([
      WorkOrder.countDocuments(),
      WorkOrder.countDocuments({ status: 'completed' }),
      WorkOrder.countDocuments({ status: 'pending' }),
      WorkOrder.countDocuments({ status: 'in_progress' }),
      User.countDocuments({ role: 'field_worker' }),
      Location.countDocuments({ status: { $in: ['available', 'on_job'] } }),
      WorkOrder.countDocuments({ status: 'completed' }) // Mock revenue calculation
    ]);

    const completionRate = totalOrders > 0 
      ? ((completedOrders / totalOrders) * 100).toFixed(1)
      : 0;

    res.json({
      totalOrders,
      completedOrders,
      pendingOrders,
      inProgressOrders,
      totalWorkers,
      activeWorkers,
      completionRate,
      totalRevenue: totalRevenue * 250 // Mock: $250 per completed job
    });
  } catch (error) {
    console.error('Error fetching stats:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// @desc    Get work orders over time (last 30 days)
// @route   GET /api/analytics/orders-timeline
// @access  Private (Admin/Manager only)
router.get('/orders-timeline', protect, async (req, res) => {
  try {
    if (req.user.role === 'field_worker') {
      return res.status(403).json({ message: 'Access denied' });
    }

    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const orders = await WorkOrder.aggregate([
      {
        $match: {
          createdAt: { $gte: thirtyDaysAgo }
        }
      },
      {
        $group: {
          _id: {
            $dateToString: { format: '%Y-%m-%d', date: '$createdAt' }
          },
          completed: {
            $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] }
          },
          pending: {
            $sum: { $cond: [{ $eq: ['$status', 'pending'] }, 1, 0] }
          },
          inProgress: {
            $sum: { $cond: [{ $eq: ['$status', 'in_progress'] }, 1, 0] }
          },
          total: { $sum: 1 }
        }
      },
      { $sort: { _id: 1 } }
    ]);

    res.json(orders);
  } catch (error) {
    console.error('Error fetching timeline:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// @desc    Get work orders by priority
// @route   GET /api/analytics/orders-by-priority
// @access  Private (Admin/Manager only)
router.get('/orders-by-priority', protect, async (req, res) => {
  try {
    if (req.user.role === 'field_worker') {
      return res.status(403).json({ message: 'Access denied' });
    }

    const priorityData = await WorkOrder.aggregate([
      {
        $group: {
          _id: '$priority',
          count: { $sum: 1 }
        }
      }
    ]);

    res.json(priorityData);
  } catch (error) {
    console.error('Error fetching priority data:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// @desc    Get work orders by status
// @route   GET /api/analytics/orders-by-status
// @access  Private (Admin/Manager only)
router.get('/orders-by-status', protect, async (req, res) => {
  try {
    if (req.user.role === 'field_worker') {
      return res.status(403).json({ message: 'Access denied' });
    }

    const statusData = await WorkOrder.aggregate([
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 }
        }
      }
    ]);

    res.json(statusData);
  } catch (error) {
    console.error('Error fetching status data:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// @desc    Get top performing workers
// @route   GET /api/analytics/top-workers
// @access  Private (Admin/Manager only)
router.get('/top-workers', protect, async (req, res) => {
  try {
    if (req.user.role === 'field_worker') {
      return res.status(403).json({ message: 'Access denied' });
    }

    const topWorkers = await WorkOrder.aggregate([
      {
        $match: {
          status: 'completed',
          assignedTo: { $exists: true }
        }
      },
      {
        $group: {
          _id: '$assignedTo',
          completedJobs: { $sum: 1 }
        }
      },
      { $sort: { completedJobs: -1 } },
      { $limit: 10 },
      {
        $lookup: {
          from: 'users',
          localField: '_id',
          foreignField: '_id',
          as: 'worker'
        }
      },
      { $unwind: '$worker' },
      {
        $project: {
          name: '$worker.name',
          email: '$worker.email',
          completedJobs: 1
        }
      }
    ]);

    res.json(topWorkers);
  } catch (error) {
    console.error('Error fetching top workers:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// @desc    Get revenue over time (mock data)
// @route   GET /api/analytics/revenue-timeline
// @access  Private (Admin/Manager only)
router.get('/revenue-timeline', protect, async (req, res) => {
  try {
    if (req.user.role === 'field_worker') {
      return res.status(403).json({ message: 'Access denied' });
    }

    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const revenue = await WorkOrder.aggregate([
      {
        $match: {
          status: 'completed',
          completionTime: { $gte: thirtyDaysAgo }
        }
      },
      {
        $group: {
          _id: {
            $dateToString: { format: '%Y-%m-%d', date: '$completionTime' }
          },
          revenue: { $sum: 250 }, // Mock: $250 per job
          jobs: { $sum: 1 }
        }
      },
      { $sort: { _id: 1 } }
    ]);

    res.json(revenue);
  } catch (error) {
    console.error('Error fetching revenue:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

module.exports = router;