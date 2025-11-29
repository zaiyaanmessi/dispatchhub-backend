const express = require('express');
const router = express.Router();
const WorkOrder = require('../models/WorkOrder');
const User = require('../models/User');
const { protect } = require('../middleware/authMiddleware');

// @desc    Get all work orders
// @route   GET /api/workorders
// @access  Private
router.get('/', protect, async (req, res) => {
  try {
    const { status, assignedTo, priority } = req.query;
    let filter = {};

    if (status) filter.status = status;
    if (assignedTo) filter.assignedTo = assignedTo;
    if (priority) filter.priority = priority;

    // If user is field worker, only show their assigned work orders
    if (req.user.role === 'field_worker') {
      filter.assignedTo = req.user._id;
    }

    const workOrders = await WorkOrder.find(filter)
      .populate('assignedTo', 'name email')
      .populate('createdBy', 'name email')
      .sort({ createdAt: -1 });

    res.json(workOrders);
  } catch (error) {
    console.error('Error fetching work orders:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// @desc    Get single work order
// @route   GET /api/workorders/:id
// @access  Private
router.get('/:id', protect, async (req, res) => {
  try {
    const workOrder = await WorkOrder.findById(req.params.id)
      .populate('assignedTo', 'name email')
      .populate('createdBy', 'name email');

    if (!workOrder) {
      return res.status(404).json({ message: 'Work order not found' });
    }

    // Check if field worker is trying to access someone else's work order
    if (req.user.role === 'field_worker' && 
        workOrder.assignedTo && 
        workOrder.assignedTo._id.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Access denied' });
    }

    res.json(workOrder);
  } catch (error) {
    console.error('Error fetching work order:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// @desc    Create new work order
// @route   POST /api/workorders
// @access  Private (Admin/Manager only)
router.post('/', protect, async (req, res) => {
  try {
    if (req.user.role === 'field_worker') {
      return res.status(403).json({ message: 'Only admins and managers can create work orders' });
    }

    console.log('Received request body:', JSON.stringify(req.body, null, 2)); // DEBUG

    const { 
      title, 
      description, 
      customer, 
      location, 
      priority, 
      assignedTo, 
      scheduledDate,
      estimatedDuration 
    } = req.body;

    console.log('Customer data:', customer); // DEBUG
    console.log('Location data:', location); // DEBUG

    const workOrder = new WorkOrder({
      title,
      description,
      customer,
      location,
      priority,
      assignedTo: assignedTo || null,
      scheduledDate,
      estimatedDuration,
      createdBy: req.user._id,
      status: assignedTo ? 'assigned' : 'pending'
    });

    await workOrder.save();

    const populatedWorkOrder = await WorkOrder.findById(workOrder._id)
      .populate('assignedTo', 'name email')
      .populate('createdBy', 'name email');

    res.status(201).json(populatedWorkOrder);
  } catch (error) {
    console.error('Error creating work order:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// @desc    Update work order status
// @route   PUT /api/workorders/:id/status
// @access  Private
router.put('/:id/status', protect, async (req, res) => {
  try {
    const { status } = req.body;
    const workOrder = await WorkOrder.findById(req.params.id);

    if (!workOrder) {
      return res.status(404).json({ message: 'Work order not found' });
    }

    // Field workers can only update their own assigned work orders
    if (req.user.role === 'field_worker') {
      if (!workOrder.assignedTo || workOrder.assignedTo.toString() !== req.user._id.toString()) {
        return res.status(403).json({ message: 'You can only update your own work orders' });
      }
    }

    // Update status
    workOrder.status = status;
    
    // If starting work, set startTime
    if (status === 'in_progress' && !workOrder.startTime) {
      workOrder.startTime = new Date();
    }
    
    // If completing, set completion time and calculate duration
    if (status === 'completed') {
      workOrder.completionTime = new Date();
      if (workOrder.startTime) {
        workOrder.calculateDuration();
      }
    }
    
    await workOrder.save();

    const updatedWorkOrder = await WorkOrder.findById(workOrder._id)
      .populate('assignedTo', 'name email')
      .populate('createdBy', 'name email');

    res.json(updatedWorkOrder);
  } catch (error) {
    console.error('Error updating work order status:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// @desc    Add note to work order
// @route   POST /api/workorders/:id/notes
// @access  Private
router.post('/:id/notes', protect, async (req, res) => {
  try {
    const { content } = req.body;
    const workOrder = await WorkOrder.findById(req.params.id);

    if (!workOrder) {
      return res.status(404).json({ message: 'Work order not found' });
    }

    workOrder.notes.push({
      content,
      user: req.user._id,
      createdAt: new Date()
    });

    await workOrder.save();

    const updatedWorkOrder = await WorkOrder.findById(workOrder._id)
      .populate('assignedTo', 'name email')
      .populate('createdBy', 'name email')
      .populate('notes.user', 'name');

    res.json(updatedWorkOrder);
  } catch (error) {
    console.error('Error adding note:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// @desc    Update work order assignment
// @route   PUT /api/workorders/:id/assign
// @access  Private (Admin/Manager only)
router.put('/:id/assign', protect, async (req, res) => {
  try {
    if (req.user.role === 'field_worker') {
      return res.status(403).json({ message: 'Only admins and managers can assign work orders' });
    }

    const { assignedTo } = req.body;
    const workOrder = await WorkOrder.findById(req.params.id);

    if (!workOrder) {
      return res.status(404).json({ message: 'Work order not found' });
    }

    workOrder.assignedTo = assignedTo;
    workOrder.status = assignedTo ? 'assigned' : 'pending';
    await workOrder.save();

    const updatedWorkOrder = await WorkOrder.findById(workOrder._id)
      .populate('assignedTo', 'name email')
      .populate('createdBy', 'name email');

    res.json(updatedWorkOrder);
  } catch (error) {
    console.error('Error assigning work order:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// @desc    Update work order
// @route   PUT /api/workorders/:id
// @access  Private (Admin/Manager only)
router.put('/:id', protect, async (req, res) => {
  try {
    if (req.user.role === 'field_worker') {
      return res.status(403).json({ message: 'Only admins and managers can update work orders' });
    }

    const workOrder = await WorkOrder.findById(req.params.id);

    if (!workOrder) {
      return res.status(404).json({ message: 'Work order not found' });
    }

    // Update fields
    const updates = req.body;
    Object.keys(updates).forEach(key => {
      if (key !== 'createdBy' && key !== '_id') {
        workOrder[key] = updates[key];
      }
    });

    await workOrder.save();

    const updatedWorkOrder = await WorkOrder.findById(workOrder._id)
      .populate('assignedTo', 'name email')
      .populate('createdBy', 'name email');

    res.json(updatedWorkOrder);
  } catch (error) {
    console.error('Error updating work order:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// @desc    Delete work order
// @route   DELETE /api/workorders/:id
// @access  Private (Admin only)
router.delete('/:id', protect, async (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Only admins can delete work orders' });
    }

    const workOrder = await WorkOrder.findByIdAndDelete(req.params.id);

    if (!workOrder) {
      return res.status(404).json({ message: 'Work order not found' });
    }

    res.json({ message: 'Work order deleted successfully' });
  } catch (error) {
    console.error('Error deleting work order:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

module.exports = router;