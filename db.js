import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = path.join(__dirname, 'data');
const SERVICES_FILE = path.join(DATA_DIR, 'services.json');
const STAFF_FILE = path.join(DATA_DIR, 'staff.json');
const BOOKINGS_FILE = path.join(DATA_DIR, 'bookings.json');

// Ensure database files exist and are seeded
function initDB() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }

  // Seed Services
  if (!fs.existsSync(SERVICES_FILE)) {
    const defaultServices = [
      {
        id: "srv-1",
        name: "Classic Haircut",
        price: 45,
        duration: 45,
        category: "Haircuts",
        description: "Standard scissor and clipper cut with wash & style."
      },
      {
        id: "srv-2",
        name: "Signature Fade & Beard",
        price: 60,
        duration: 60,
        category: "Haircuts",
        description: "Precision skin fade, line-up, hot towel beard trim & shave."
      },
      {
        id: "srv-3",
        name: "Women's Cut & Blowout",
        price: 85,
        duration: 60,
        category: "Haircuts",
        description: "Custom cut, refreshing wash, scalp massage, and professional blowout."
      },
      {
        id: "srv-4",
        name: "Blowout & Silk Press",
        price: 55,
        duration: 45,
        category: "Styling",
        description: "Wash, deep condition, blow-dry and flawless flat iron styling."
      },
      {
        id: "srv-5",
        name: "Luxury Red Carpet Updo",
        price: 95,
        duration: 75,
        category: "Styling",
        description: "Special event styling, elegant braids, buns, or pin-ups."
      },
      {
        id: "srv-6",
        name: "Signature Balayage & Tone",
        price: 195,
        duration: 150,
        category: "Coloring",
        description: "Hand-painted custom highlights, root shadow, and custom gloss toner."
      },
      {
        id: "srv-7",
        name: "Root Touch-Up (Single Process)",
        price: 80,
        duration: 90,
        category: "Coloring",
        description: "Grey coverage or root color refresh (up to 1 inch of regrowth)."
      },
      {
        id: "srv-8",
        name: "Keratin Smoothing Treatment",
        price: 250,
        duration: 120,
        category: "Treatments",
        description: "Premium smoothing system to eliminate frizz, add shine, and speed up blow-drys."
      },
      {
        id: "srv-9",
        name: "Olaplex Bond-Repair Therapy",
        price: 45,
        duration: 30,
        category: "Treatments",
        description: "Deep molecular bond-builder to restore compromised, dry or damaged hair."
      }
    ];
    fs.writeFileSync(SERVICES_FILE, JSON.stringify(defaultServices, null, 2));
  }

  // Seed Staff
  if (!fs.existsSync(STAFF_FILE)) {
    const defaultStaff = [
      {
        id: "stf-1",
        name: "Alexander Wright",
        role: "Artistic Director & Master Cutter",
        specialty: "Women's Cuts & Balayage",
        bio: "12+ years of experience trained in London & Paris. Believes in tailoring cuts that naturally flow with your lifestyle.",
        rating: 4.9,
        reviewsCount: 142,
        avatar: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=300&h=300&fit=crop&q=80"
      },
      {
        id: "stf-2",
        name: "Elena Rostova",
        role: "Master Color Specialist",
        specialty: "Creative Color, Highlights & Balayage",
        bio: "Certified L'Oréal Professionnel Colorist. Specializes in vivid fashion shades, platinum blondes, and seamless color blends.",
        rating: 5.0,
        reviewsCount: 98,
        avatar: "https://images.unsplash.com/photo-1580489944761-15a19d654956?w=300&h=300&fit=crop&q=80"
      },
      {
        id: "stf-3",
        name: "Marcus Thorne",
        role: "Head Barber",
        specialty: "Fades, Shaves & Beard Grooming",
        bio: "Over 8 years honing modern fades and hot-towel straight-razor shaves. Detail-oriented grooming guru.",
        rating: 4.8,
        reviewsCount: 185,
        avatar: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=300&h=300&fit=crop&q=80"
      },
      {
        id: "stf-4",
        name: "Chloe Bennett",
        role: "Stylist & Treatment Expert",
        specialty: "Keratin, Silk Press & Event Updos",
        bio: "Specializes in protective hair treatments, silk presses, and gorgeous updos. Loves helping clients restore and maintain natural hair health.",
        rating: 4.9,
        reviewsCount: 74,
        avatar: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=300&h=300&fit=crop&q=80"
      }
    ];
    fs.writeFileSync(STAFF_FILE, JSON.stringify(defaultStaff, null, 2));
  }

  // Seed Bookings
  if (!fs.existsSync(BOOKINGS_FILE)) {
    fs.writeFileSync(BOOKINGS_FILE, JSON.stringify([], null, 2));
  }
}

initDB();

// Helper functions to read/write JSON files
function readJSON(file) {
  try {
    const data = fs.readFileSync(file, 'utf8');
    return JSON.parse(data);
  } catch (error) {
    console.error(`Error reading ${file}:`, error);
    return [];
  }
}

function writeJSON(file, data) {
  try {
    fs.writeFileSync(file, JSON.stringify(data, null, 2));
    return true;
  } catch (error) {
    console.error(`Error writing to ${file}:`, error);
    return false;
  }
}

// Services CRUD
export const db = {
  getServices: () => readJSON(SERVICES_FILE),
  
  saveService: (service) => {
    const services = readJSON(SERVICES_FILE);
    if (service.id) {
      // Edit
      const index = services.findIndex(s => s.id === service.id);
      if (index !== -1) {
        services[index] = { ...services[index], ...service };
      } else {
        return false;
      }
    } else {
      // Add
      service.id = 'srv-' + Math.random().toString(36).substr(2, 9);
      services.push(service);
    }
    return writeJSON(SERVICES_FILE, services) ? service : false;
  },

  deleteService: (id) => {
    const services = readJSON(SERVICES_FILE);
    const filtered = services.filter(s => s.id !== id);
    if (services.length === filtered.length) return false;
    return writeJSON(SERVICES_FILE, filtered);
  },

  // Staff CRUD
  getStaff: () => readJSON(STAFF_FILE),

  saveStaff: (member) => {
    const staff = readJSON(STAFF_FILE);
    if (member.id) {
      // Edit
      const index = staff.findIndex(s => s.id === member.id);
      if (index !== -1) {
        staff[index] = { ...staff[index], ...member };
      } else {
        return false;
      }
    } else {
      // Add
      member.id = 'stf-' + Math.random().toString(36).substr(2, 9);
      if (!member.avatar) {
        member.avatar = "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=300&h=300&fit=crop&q=80"; // Default avatar
      }
      member.rating = 5.0;
      member.reviewsCount = 0;
      staff.push(member);
    }
    return writeJSON(STAFF_FILE, staff) ? member : false;
  },

  deleteStaff: (id) => {
    const staff = readJSON(STAFF_FILE);
    const filtered = staff.filter(s => s.id !== id);
    if (staff.length === filtered.length) return false;
    return writeJSON(STAFF_FILE, filtered);
  },

  // Bookings Operations
  getBookings: () => readJSON(BOOKINGS_FILE),

  createBooking: (bookingData) => {
    const bookings = readJSON(BOOKINGS_FILE);
    
    // Generate simple readable confirmation code, e.g., AURA-1849
    const codeNum = Math.floor(1000 + Math.random() * 9000);
    const code = `AURA-${codeNum}`;
    
    const newBooking = {
      id: 'bkg-' + Math.random().toString(36).substr(2, 9),
      code,
      customerName: bookingData.customerName,
      customerEmail: bookingData.customerEmail,
      customerPhone: bookingData.customerPhone,
      notes: bookingData.notes || '',
      services: bookingData.services, // Array of service IDs
      staffId: bookingData.staffId, // Selected staff ID
      date: bookingData.date, // YYYY-MM-DD
      time: bookingData.time, // HH:MM
      totalPrice: bookingData.totalPrice,
      totalDuration: bookingData.totalDuration,
      status: 'Pending', // Pending, Confirmed, Completed, Cancelled
      createdAt: new Date().toISOString()
    };
    
    bookings.push(newBooking);
    if (writeJSON(BOOKINGS_FILE, bookings)) {
      return newBooking;
    }
    return null;
  },

  updateBookingStatus: (id, status) => {
    const bookings = readJSON(BOOKINGS_FILE);
    const index = bookings.findIndex(b => b.id === id);
    if (index !== -1) {
      bookings[index].status = status;
      return writeJSON(BOOKINGS_FILE, bookings) ? bookings[index] : null;
    }
    return null;
  }
};
