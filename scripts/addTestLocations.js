const mongoose = require('mongoose');
const Location = require('../models/Location');
const User = require('../models/User');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });

mongoose.connect(process.env.MONGO_URI) // Changed from MONGODB_URI to MONGO_URI
  .then(async () => {
    console.log('✅ Connected to MongoDB\n');
    
    const workers = await User.find({ role: 'field_worker' });
    
    if (workers.length === 0) {
      console.log('❌ No field workers found! Create some first.');
      process.exit(0);
    }

    console.log(`Found ${workers.length} field workers:\n`);
    
    const bostonBase = { lat: 42.3601, lng: -71.0589 };
    const statuses = ['available', 'on_job', 'break'];
    
    for (let i = 0; i < workers.length; i++) {
      const worker = workers[i];
      const randomLat = bostonBase.lat + (Math.random() - 0.5) * 0.05;
      const randomLng = bostonBase.lng + (Math.random() - 0.5) * 0.05;
      
      await Location.findOneAndUpdate(
        { user: worker._id },
        {
          user: worker._id,
          coordinates: [randomLng, randomLat],
          status: statuses[i % statuses.length],
          battery: Math.floor(Math.random() * 40) + 60,
          accuracy: Math.floor(Math.random() * 20) + 5,
          speed: Math.random() * 15,
          lastUpdated: new Date()
        },
        { upsert: true, new: true }
      );
      
      console.log(`  ✅ Added location for ${worker.name}`);
    }
    
    console.log('\n🎉 All test locations added successfully!');
    console.log('👉 Go to http://localhost:3000/tracking\n');
    process.exit(0);
  })
  .catch(err => {
    console.error('❌ Error:', err);
    process.exit(1);
  });