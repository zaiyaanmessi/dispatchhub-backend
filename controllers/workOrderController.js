const WorkOrder = require('../models/WorkOrder');
const User = require('../models/User');

// @desc    Create new work order
// @route   POST /api/workorders
// @access  Private (Admin, Manager)
const createWorkOrder = async (req, res) => {
  try {
    const {
      title,
      description,
      priority,
      customer,
      location,
      scheduledDate,
      estimatedDuration,
      requiredSkills,
      assignedTo
    } = req.body;

    // Validation
    if (!title || !description || !customer || !location) {
      return res.status(400).json({
        success: false,
        message: 'Please provide title, description, customer info, and location'
      });
    }

    if (!location.coordinates || location.coordinates.length !== 2) {
      return res.status(400).json({
        success: false,
        message: 'Please provide valid coordinates [longitude, latitude]'
      });
    }

    if (!location.address) {
      return res.status(400).json({
        success: false,
        message: 'Please provide an address'
      });
    }

    // If assigned to someone, verify they exist and are field worker
    if (assignedTo) {
      const worker = await User.findById(assignedTo);
      if (!worker) {
        return res.status(404).json({
          success: false,
          message: 'Assigned worker not found'
        });
      }
      if (worker.role !== 'field_worker') {
        return res.status(400).json({
          success: false,
          message: 'Can only assign to field workers'
        });
      }
    }

    // Create work order
    const workOrder = await WorkOrder.create({
      title,
      description,
      priority: priority || 'medium',
      customer,
      location,
      scheduledDate,
      estimatedDuration: estimatedDuration || 60,
      requiredSkills: requiredSkills || [],
      assignedTo: assignedTo || null,
      createdBy: req.user._id,
      status: assignedTo ? 'assigned' : 'pending'
    });

    // Populate references
    await workOrder.populate('assignedTo', 'name email phone skills');
    await workOrder.populate('createdBy', 'name email');

    res.status(201).json({
      success: true,
      message: 'Work order created successfully',
      data: workOrder
    });
  } catch (error) {
    console.error('Create Work Order Error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};

// @desc    Get all work orders (with filters)
// @route   GET /api/workorders
// @access  Private
const getWorkOrders = async (req, res) => {
  try {
    const {
      status,
      priority,
      assignedTo,
      createdBy,
      page = 1,
      limit = 10,
      sortBy = '-createdAt'
    } = req.query;

    // Build query
    const query = {};

    // Role-based filtering
    if (req.user.role === 'field_worker') {
      // Field workers only see their assigned jobs
      query.assignedTo = req.user._id;
    }

    // Apply filters
    if (status) query.status = status;
    if (priority) query.priority = priority;
    if (assignedTo && req.user.role !== 'field_worker') query.assignedTo = assignedTo;
    if (createdBy) query.createdBy = createdBy;

    // Pagination
    const skip = (parseInt(page) - 1) * parseInt(limit);

    // Execute query
    const workOrders = await WorkOrder.find(query)
      .populate('assignedTo', 'name email phone avatar skills availability')
      .populate('createdBy', 'name email')
      .sort(sortBy)
      .skip(skip)
      .limit(parseInt(limit));

    // Get total count
    const total = await WorkOrder.countDocuments(query);

    res.status(200).json({
      success: true,
      count: workOrders.length,
      total,
      page: parseInt(page),
      pages: Math.ceil(total / parseInt(limit)),
      data: workOrders
    });
  } catch (error) {
    console.error('Get Work Orders Error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};

// @desc    Get single work order by ID
// @route   GET /api/workorders/:id
// @access  Private
const getWorkOrderById = async (req, res) => {
  try {
    const workOrder = await WorkOrder.findById(req.params.id)
      .populate('assignedTo', 'name email phone avatar skills availability stats')
      .populate('createdBy', 'name email')
      .populate('notes.user', 'name email');

    if (!workOrder) {
      return res.status(404).json({
        success: false,
        message: 'Work order not found'
      });
    }

    // Check access permissions
    if (req.user.role === 'field_worker' && 
        workOrder.assignedTo?._id.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to view this work order'
      });
    }

    res.status(200).json({
      success: true,
      data: workOrder
    });
  } catch (error) {
    console.error('Get Work Order Error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};

// @desc    Update work order
// @route   PUT /api/workorders/:id
// @access  Private
const updateWorkOrder = async (req, res) => {
  try {
    let workOrder = await WorkOrder.findById(req.params.id);

    if (!workOrder) {
      return res.status(404).json({
        success: false,
        message: 'Work order not found'
      });
    }

    // Check permissions
    const isAdmin = req.user.role === 'admin' || req.user.role === 'manager';
    const isAssignedWorker = workOrder.assignedTo?.toString() === req.user._id.toString();

    if (!isAdmin && !isAssignedWorker) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to update this work order'
      });
    }

    // Field workers can only update status and add notes
    if (req.user.role === 'field_worker') {
      const allowedUpdates = ['status', 'notes', 'completionNotes'];
      const updates = Object.keys(req.body);
      const isValidUpdate = updates.every(update => allowedUpdates.includes(update));

      if (!isValidUpdate) {
        return res.status(403).json({
          success: false,
          message: 'Field workers can only update status and notes'
        });
      }
    }

    // Update work order
    workOrder = await WorkOrder.findByIdAndUpdate(
      req.params.id,
      req.body,
      {
        new: true,
        runValidators: true
      }
    )
      .populate('assignedTo', 'name email phone avatar skills')
      .populate('createdBy', 'name email');

    res.status(200).json({
      success: true,
      message: 'Work order updated successfully',
      data: workOrder
    });
  } catch (error) {
    console.error('Update Work Order Error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};

// @desc    Update work order status
// @route   PATCH /api/workorders/:id/status
// @access  Private (Field Worker can update their own)
const updateStatus = async (req, res) => {
  try {
    const { status } = req.body;

    if (!status) {
      return res.status(400).json({
        success: false,
        message: 'Please provide status'
      });
    }

    const workOrder = await WorkOrder.findById(req.params.id);

    if (!workOrder) {
      return res.status(404).json({
        success: false,
        message: 'Work order not found'
      });
    }

    // Check permissions
    const isAdmin = req.user.role === 'admin' || req.user.role === 'manager';
    const isAssignedWorker = workOrder.assignedTo?.toString() === req.user._id.toString();

    if (!isAdmin && !isAssignedWorker) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to update this work order'
      });
    }

    // Update timestamps based on status
    if (status === 'in_progress' && !workOrder.startTime) {
      workOrder.startTime = new Date();
    }

    if (status === 'completed' && !workOrder.completionTime) {
      workOrder.completionTime = new Date();
      workOrder.calculateDuration();
    }

    workOrder.status = status;
    await workOrder.save();

    await workOrder.populate('assignedTo', 'name email phone avatar');
    await workOrder.populate('createdBy', 'name email');

    res.status(200).json({
      success: true,
      message: 'Status updated successfully',
      data: workOrder
    });
  } catch (error) {
    console.error('Update Status Error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};

// @desc    Assign work order to field worker
// @route   PATCH /api/workorders/:id/assign
// @access  Private (Admin, Manager)
const assignWorkOrder = async (req, res) => {
  try {
    const { workerId } = req.body;

    if (!workerId) {
      return res.status(400).json({
        success: false,
        message: 'Please provide worker ID'
      });
    }

    const worker = await User.findById(workerId);
    if (!worker || worker.role !== 'field_worker') {
      return res.status(404).json({
        success: false,
        message: 'Field worker not found'
      });
    }

    const workOrder = await WorkOrder.findById(req.params.id);
    if (!workOrder) {
      return res.status(404).json({
        success: false,
        message: 'Work order not found'
      });
    }

    workOrder.assignedTo = workerId;
    workOrder.status = 'assigned';
    await workOrder.save();

    await workOrder.populate('assignedTo', 'name email phone avatar skills availability');
    await workOrder.populate('createdBy', 'name email');

    res.status(200).json({
      success: true,
      message: 'Work order assigned successfully',
      data: workOrder
    });
  } catch (error) {
    console.error('Assign Work Order Error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};

// @desc    Delete work order
// @route   DELETE /api/workorders/:id
// @access  Private (Admin, Manager)
const deleteWorkOrder = async (req, res) => {
  try {
    const workOrder = await WorkOrder.findById(req.params.id);

    if (!workOrder) {
      return res.status(404).json({
        success: false,
        message: 'Work order not found'
      });
    }

    await workOrder.deleteOne();

    res.status(200).json({
      success: true,
      message: 'Work order deleted successfully'
    });
  } catch (error) {
    console.error('Delete Work Order Error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};

// @desc    Add note to work order
// @route   POST /api/workorders/:id/notes
// @access  Private
const addNote = async (req, res) => {
  try {
    const { content } = req.body;

    if (!content) {
      return res.status(400).json({
        success: false,
        message: 'Please provide note content'
      });
    }

    const workOrder = await WorkOrder.findById(req.params.id);

    if (!workOrder) {
      return res.status(404).json({
        success: false,
        message: 'Work order not found'
      });
    }

    workOrder.notes.push({
      user: req.user._id,
      content,
      createdAt: new Date()
    });

    await workOrder.save();
    await workOrder.populate('notes.user', 'name email avatar');

    res.status(200).json({
      success: true,
      message: 'Note added successfully',
      data: workOrder
    });
  } catch (error) {
    console.error('Add Note Error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};

module.exports = {
  createWorkOrder,
  getWorkOrders,
  getWorkOrderById,
  updateWorkOrder,
  updateStatus,
  assignWorkOrder,
  deleteWorkOrder,
  addNote
};