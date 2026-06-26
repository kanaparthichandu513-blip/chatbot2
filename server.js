import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import { db } from './db.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;

// Middlewares
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Standard Operating Hours
const SALON_START_HOUR = 9; // 09:00 AM
const SALON_END_HOUR = 18;  // 06:00 PM
const SLOT_INTERVAL_MINS = 30; // 30 minutes steps

// Helper to convert time string (HH:MM) to minutes from midnight
function timeToMins(timeStr) {
  const [hours, minutes] = timeStr.split(':').map(Number);
  return hours * 60 + minutes;
}

// Helper to convert minutes from midnight to time string (HH:MM)
function minsToTime(mins) {
  const hours = Math.floor(mins / 60);
  const minutes = mins % 60;
  return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`;
}

// ----------------------------------------------------
// CUSTOMER APIS
// ----------------------------------------------------

// Get all services
app.get('/api/services', (req, res) => {
  try {
    const services = db.getServices();
    res.json(services);
  } catch (error) {
    res.status(500).json({ error: 'Failed to retrieve services' });
  }
});

// Get all staff
app.get('/api/staff', (req, res) => {
  try {
    const staff = db.getStaff();
    res.json(staff);
  } catch (error) {
    res.status(500).json({ error: 'Failed to retrieve staff' });
  }
});

// Calculate available slots for a given date and staff member
app.get('/api/slots', (req, res) => {
  try {
    const { date, staffId, duration } = req.query;
    
    if (!date || !staffId) {
      return res.status(400).json({ error: 'date and staffId are required query parameters' });
    }

    const bookingDuration = parseInt(duration) || 30; // default booking duration is 30 mins
    
    const staffMembers = db.getStaff();
    const staffExists = staffMembers.some(s => s.id === staffId);
    if (!staffExists) {
      return res.status(404).json({ error: 'Staff member not found' });
    }

    // Get all active bookings for this staff on this date
    const bookings = db.getBookings().filter(b => 
      b.staffId === staffId && 
      b.date === date && 
      b.status !== 'Cancelled'
    );

    // Generate all standard time slots (minutes from midnight)
    const startMins = SALON_START_HOUR * 60;
    const endMins = SALON_END_HOUR * 60;
    
    const slots = [];
    
    // For each possible start time, check if the booking fits
    for (let time = startMins; time + bookingDuration <= endMins; time += SLOT_INTERVAL_MINS) {
      const slotStart = time;
      const slotEnd = time + bookingDuration;
      
      let isOverlap = false;

      // Check against existing bookings on this day for this stylist
      for (const booking of bookings) {
        const bStart = timeToMins(booking.time);
        const bEnd = bStart + booking.totalDuration;

        // Overlap conditions:
        // A new slot overlaps with an existing booking if the new slot starts before the booking ends,
        // and ends after the booking starts.
        if (slotStart < bEnd && slotEnd > bStart) {
          isOverlap = true;
          break;
        }
      }

      // If booking is today, block past hours
      const todayStr = new Date().toISOString().split('T')[0];
      if (date === todayStr) {
        const now = new Date();
        const currentMins = now.getHours() * 60 + now.getMinutes();
        if (slotStart < currentMins + 30) { // must book at least 30 minutes in advance
          isOverlap = true;
        }
      }

      if (!isOverlap) {
        slots.push(minsToTime(slotStart));
      }
    }

    res.json(slots);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to calculate available slots' });
  }
});

// Create a new booking
app.post('/api/bookings', (req, res) => {
  try {
    const { customerName, customerEmail, customerPhone, services, staffId, date, time, notes } = req.body;
    
    if (!customerName || !customerEmail || !customerPhone || !services || !services.length || !staffId || !date || !time) {
      return res.status(400).json({ error: 'Missing required fields for booking' });
    }

    // Retrieve service details to calculate totals
    const allServices = db.getServices();
    const selectedServices = allServices.filter(s => services.includes(s.id));
    
    if (selectedServices.length === 0) {
      return res.status(400).json({ error: 'Invalid service IDs' });
    }

    const totalPrice = selectedServices.reduce((sum, s) => sum + s.price, 0);
    const totalDuration = selectedServices.reduce((sum, s) => sum + s.duration, 0);

    const bookingData = {
      customerName,
      customerEmail,
      customerPhone,
      services: selectedServices.map(s => ({ id: s.id, name: s.name, price: s.price })),
      staffId,
      date,
      time,
      totalPrice,
      totalDuration,
      notes
    };

    const newBooking = db.createBooking(bookingData);
    if (newBooking) {
      res.status(201).json(newBooking);
    } else {
      res.status(500).json({ error: 'Failed to create booking in database' });
    }
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to register booking' });
  }
});

// Lookup booking status by confirmation code
app.get('/api/bookings/:code', (req, res) => {
  try {
    const { code } = req.params;
    const bookings = db.getBookings();
    const booking = bookings.find(b => b.code.toUpperCase() === code.toUpperCase());
    
    if (!booking) {
      return res.status(404).json({ error: 'Booking reference not found' });
    }

    // Get staff name for readability
    const staff = db.getStaff().find(s => s.id === booking.staffId);
    const bookingDetails = {
      ...booking,
      staffName: staff ? staff.name : 'Any Stylist'
    };

    res.json(bookingDetails);
  } catch (error) {
    res.status(500).json({ error: 'Failed to query booking' });
  }
});


// ----------------------------------------------------
// ADMIN APIS
// ----------------------------------------------------

// Get all bookings (with search/filters)
app.get('/api/admin/bookings', (req, res) => {
  try {
    let bookings = db.getBookings();
    const staff = db.getStaff();
    
    // Attach staff name to each booking for convenient display
    bookings = bookings.map(b => {
      const stylist = staff.find(s => s.id === b.staffId);
      return {
        ...b,
        staffName: stylist ? stylist.name : 'Unknown Stylist'
      };
    });

    // Sort bookings chronologically, closest/newest first
    bookings.sort((a, b) => {
      const dateA = new Date(`${a.date}T${a.time}`);
      const dateB = new Date(`${b.date}T${b.time}`);
      return dateB - dateA;
    });

    res.json(bookings);
  } catch (error) {
    res.status(500).json({ error: 'Failed to retrieve admin bookings' });
  }
});

// Update booking status (Pending, Confirmed, Completed, Cancelled)
app.put('/api/admin/bookings/:id/status', (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!['Pending', 'Confirmed', 'Completed', 'Cancelled'].includes(status)) {
      return res.status(400).json({ error: 'Invalid booking status' });
    }

    const updated = db.updateBookingStatus(id, status);
    if (updated) {
      res.json(updated);
    } else {
      res.status(404).json({ error: 'Booking not found' });
    }
  } catch (error) {
    res.status(500).json({ error: 'Failed to update booking status' });
  }
});

// Admin Dashboard Stats
app.get('/api/admin/stats', (req, res) => {
  try {
    const bookings = db.getBookings();
    const services = db.getServices();
    const staff = db.getStaff();
    
    // Revenue calculations (Confirmed and Completed)
    const validBookings = bookings.filter(b => b.status === 'Confirmed' || b.status === 'Completed');
    const totalRevenue = validBookings.reduce((sum, b) => sum + b.totalPrice, 0);
    const pendingBookings = bookings.filter(b => b.status === 'Pending').length;

    // Services breakdown
    const serviceCounts = {};
    bookings.forEach(b => {
      if (b.status === 'Cancelled') return;
      b.services.forEach(s => {
        serviceCounts[s.name] = (serviceCounts[s.name] || 0) + 1;
      });
    });
    
    const serviceStats = Object.keys(serviceCounts).map(name => ({
      name,
      count: serviceCounts[name]
    })).sort((a, b) => b.count - a.count).slice(0, 5); // top 5 services

    // Stylist booking breakdown
    const staffCounts = {};
    bookings.forEach(b => {
      if (b.status === 'Cancelled') return;
      const stylist = staff.find(s => s.id === b.staffId);
      const name = stylist ? stylist.name : 'Unknown';
      staffCounts[name] = (staffCounts[name] || 0) + 1;
    });

    const staffStats = Object.keys(staffCounts).map(name => ({
      name,
      count: staffCounts[name]
    }));

    // Weekly earnings (past 7 days including today)
    const earningsByDay = {};
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dayStr = d.toISOString().split('T')[0];
      earningsByDay[dayStr] = 0;
    }

    validBookings.forEach(b => {
      if (earningsByDay[b.date] !== undefined) {
        earningsByDay[b.date] += b.totalPrice;
      }
    });

    const dailyEarnings = Object.keys(earningsByDay).map(date => ({
      date: date.substring(5), // MM-DD format for brevity
      earnings: earningsByDay[date]
    }));

    res.json({
      totalRevenue,
      totalBookings: bookings.length,
      pendingBookings,
      activeStylists: staff.length,
      serviceStats,
      staffStats,
      dailyEarnings
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to compile stats' });
  }
});

// Admin Services CRUD
app.post('/api/admin/services', (req, res) => {
  try {
    const { name, price, duration, category, description } = req.body;
    if (!name || !price || !duration || !category) {
      return res.status(400).json({ error: 'Missing service fields' });
    }
    const newService = db.saveService({ name, price: parseFloat(price), duration: parseInt(duration), category, description });
    if (newService) res.status(201).json(newService);
    else res.status(500).json({ error: 'Failed to create service' });
  } catch (error) {
    res.status(500).json({ error: 'Error' });
  }
});

app.put('/api/admin/services/:id', (req, res) => {
  try {
    const { id } = req.params;
    const { name, price, duration, category, description } = req.body;
    const updated = db.saveService({ id, name, price: parseFloat(price), duration: parseInt(duration), category, description });
    if (updated) res.json(updated);
    else res.status(404).json({ error: 'Service not found or edit failed' });
  } catch (error) {
    res.status(500).json({ error: 'Error' });
  }
});

app.delete('/api/admin/services/:id', (req, res) => {
  try {
    const { id } = req.params;
    const success = db.deleteService(id);
    if (success) res.json({ success: true });
    else res.status(404).json({ error: 'Service not found' });
  } catch (error) {
    res.status(500).json({ error: 'Error' });
  }
});

// Admin Staff CRUD
app.post('/api/admin/staff', (req, res) => {
  try {
    const { name, role, specialty, bio, avatar } = req.body;
    if (!name || !role || !specialty) {
      return res.status(400).json({ error: 'Missing stylist fields' });
    }
    const newStaff = db.saveStaff({ name, role, specialty, bio, avatar });
    if (newStaff) res.status(201).json(newStaff);
    else res.status(500).json({ error: 'Failed to create stylist profile' });
  } catch (error) {
    res.status(500).json({ error: 'Error' });
  }
});

app.put('/api/admin/staff/:id', (req, res) => {
  try {
    const { id } = req.params;
    const { name, role, specialty, bio, avatar } = req.body;
    const updated = db.saveStaff({ id, name, role, specialty, bio, avatar });
    if (updated) res.json(updated);
    else res.status(404).json({ error: 'Stylist profile not found or edit failed' });
  } catch (error) {
    res.status(500).json({ error: 'Error' });
  }
});

app.delete('/api/admin/staff/:id', (req, res) => {
  try {
    const { id } = req.params;
    const success = db.deleteStaff(id);
    if (success) res.json({ success: true });
    else res.status(404).json({ error: 'Stylist profile not found' });
  } catch (error) {
    res.status(500).json({ error: 'Error' });
  }
});

// Fallback HTML page routing (optional index mapping)
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Start listening
app.listen(PORT, () => {
  console.log(`Salon backend running on http://localhost:${PORT}`);
});
