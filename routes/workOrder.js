const express = require('express');
const router = express.Router();
const WorkOrder = require('../models/WorkOrder');
const auth = require('../middleware/auth');

// Get all work orders (with optional filtering)
router.get('/', auth, async (req, res) => {
  try {
    const { status, assignedTo, priority } = req.query;
    let filter = {};

    if (status) filter.status = status;
    if (assignedTo) filter.assignedTo = assignedTo;
    if (priority) filter.priority = priority;

    // If user is field worker, only show their assigned work orders
    if (req.user.role === 'field_worker') {
      filter.assignedTo = req.user.userId;
    }

    const workOrders = await WorkOrder.find(filter)
      .populate('assignedTo', 'name email')
      .populate('createdBy', 'name email')
      .sort({ createdAt: -1 });

    res.json(workOrders);
  } catch (error) {
    console.error('Error fetching work orders:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Get single work order by ID
router.get('/:id', auth, async (req, res) => {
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
        workOrder.assignedTo._id.toString() !== req.user.userId) {
      return res.status(403).json({ message: 'Access denied' });
    }

    res.json(workOrder);
  } catch (error) {
    console.error('Error fetching work order:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Create new work order (admin and manager only)
router.post('/', auth, async (req, res) => {
  try {
    if (req.user.role === 'field_worker') {
      return res.status(403).json({ message: 'Only admins and managers can create work orders' });
    }

    const { title, description, location, priority, assignedTo, dueDate } = req.body;

    const workOrder = new WorkOrder({
      title,
      description,
      location,
      priority,
      assignedTo: assignedTo || null,
      dueDate,
      createdBy: req.user.userId,
      status: assignedTo ? 'assigned' : 'pending'
    });

    await workOrder.save();

    const populatedWorkOrder = await WorkOrder.findById(workOrder._id)
      .populate('assignedTo', 'name email')
      .populate('createdBy', 'name email');

    res.status(201).json(populatedWorkOrder);
  } catch (error) {
    console.error('Error creating work order:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Update work order status
router.put('/:id/status', auth, async (req, res) => {
  try {
    const { status } = req.body;
    const workOrder = await WorkOrder.findById(req.params.id);

    if (!workOrder) {
      return res.status(404).json({ message: 'Work order not found' });
    }

    // Field workers can only update their own assigned work orders
    if (req.user.role === 'field_worker') {
      if (!workOrder.assignedTo || workOrder.assignedTo.toString() !== req.user.userId) {
        return res.status(403).json({ message: 'You can only update your own work orders' });
      }
    }

    workOrder.status = status;
    await workOrder.save();

    const updatedWorkOrder = await WorkOrder.findById(workOrder._id)
      .populate('assignedTo', 'name email')
      .populate('createdBy', 'name email');

    res.json(updatedWorkOrder);
  } catch (error) {
    console.error('Error updating work order status:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Add note to work order
router.post('/:id/notes', auth, async (req, res) => {
  try {
    const { text } = req.body;
    const workOrder = await WorkOrder.findById(req.params.id);

    if (!workOrder) {
      return res.status(404).json({ message: 'Work order not found' });
    }

    workOrder.notes.push({
      text,
      createdBy: req.user.userId,
      createdAt: new Date()
    });

    await workOrder.save();

    const updatedWorkOrder = await WorkOrder.findById(workOrder._id)
      .populate('assignedTo', 'name email')
      .populate('createdBy', 'name email')
      .populate('notes.createdBy', 'name');

    res.json(updatedWorkOrder);
  } catch (error) {
    console.error('Error adding note:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Update work order assignment (admin and manager only)
router.put('/:id/assign', auth, async (req, res) => {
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
    res.status(500).json({ message: 'Server error' });
  }
});

// Delete work order (admin only)
router.delete('/:id', auth, async (req, res) => {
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
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;