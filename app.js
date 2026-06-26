// Aura Salon Booking App State
const state = {
  services: [],
  staff: [],
  selectedServices: [],
  selectedStylist: null,
  selectedDate: '',
  selectedTime: '',
  currentStep: 1,
  availableSlots: []
};

// Elements
const elements = {
  header: document.getElementById('header'),
  btnBookNow: document.getElementById('btn-book-now'),
  btnHeroBook: document.getElementById('btn-hero-book'),
  servicesGrid: document.getElementById('services-grid'),
  stylistsGrid: document.getElementById('stylists-grid'),
  filtersContainer: document.getElementById('catalog-filters'),
  
  // Tracking
  trackerInput: document.getElementById('tracker-code-input'),
  btnSubmitTrack: document.getElementById('btn-submit-track'),
  trackerResult: document.getElementById('tracker-result'),
  
  // Modal Wizard
  bookingModal: document.getElementById('booking-modal'),
  btnCloseModal: document.getElementById('btn-close-modal'),
  progressBarFill: document.getElementById('progress-bar-fill'),
  btnWizardBack: document.getElementById('btn-wizard-back'),
  btnWizardNext: document.getElementById('btn-wizard-next'),
  wizardSidebar: document.getElementById('wizard-sidebar'),
  wizardFooter: document.getElementById('wizard-footer'),
  
  // Step Containers
  wizardServicesList: document.getElementById('wizard-services-list'),
  wizardStylistsList: document.getElementById('wizard-stylists-list'),
  bookingDateInput: document.getElementById('booking-date'),
  wizardSlotsGrid: document.getElementById('wizard-slots-grid'),
  contactForm: document.getElementById('booking-contact-form'),
  
  // Summary Panel
  summaryStylist: document.getElementById('summary-stylist'),
  summaryDate: document.getElementById('summary-date'),
  summaryTime: document.getElementById('summary-time'),
  summaryServicesList: document.getElementById('summary-services-list'),
  summaryDuration: document.getElementById('summary-duration'),
  summaryPrice: document.getElementById('summary-price'),
  
  // Confirmation Panel
  receiptCode: document.getElementById('receipt-code'),
  
  // Toast
  toast: document.getElementById('toast'),
  toastMessage: document.getElementById('toast-message')
};

// ----------------------------------------------------
// INITIALIZATION & API FETCHING
// ----------------------------------------------------
document.addEventListener('DOMContentLoaded', () => {
  fetchServices();
  fetchStaff();
  setupEventListeners();
  restrictPastDates();
});

// Restrict date input to today and future
function restrictPastDates() {
  const today = new Date().toISOString().split('T')[0];
  elements.bookingDateInput.min = today;
}

// Fetch Services
async function fetchServices() {
  try {
    const res = await fetch('/api/services');
    state.services = await res.json();
    renderServicesCatalog(state.services);
  } catch (error) {
    showToast('Failed to load services. Check your connection.', 'error');
  }
}

// Fetch Staff
async function fetchStaff() {
  try {
    const res = await fetch('/api/staff');
    state.staff = await res.json();
    renderStylists(state.staff);
  } catch (error) {
    showToast('Failed to load stylists.', 'error');
  }
}

// Setup Event Listeners
function setupEventListeners() {
  // Scroll navbar background
  window.addEventListener('scroll', () => {
    if (window.scrollY > 50) {
      elements.header.classList.add('scrolled');
    } else {
      elements.header.classList.remove('scrolled');
    }
  });

  // Modal open buttons
  elements.btnBookNow.addEventListener('click', openBookingModal);
  elements.btnHeroBook.addEventListener('click', openBookingModal);
  
  // Modal close
  elements.btnCloseModal.addEventListener('click', closeBookingModal);
  
  // Category filters
  elements.filtersContainer.addEventListener('click', (e) => {
    if (e.target.classList.contains('filter-btn')) {
      // Toggle active filter class
      document.querySelectorAll('.filter-btn').forEach(btn => btn.classList.remove('active'));
      e.target.classList.add('active');
      
      const category = e.target.dataset.category;
      if (category === 'all') {
        renderServicesCatalog(state.services);
      } else {
        const filtered = state.services.filter(s => s.category === category);
        renderServicesCatalog(filtered);
      }
    }
  });

  // Tracking Appointment Lookup
  elements.btnSubmitTrack.addEventListener('click', lookupBooking);
  elements.trackerInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') lookupBooking();
  });

  // Wizard Navigation
  elements.btnWizardBack.addEventListener('click', handleWizardBack);
  elements.btnWizardNext.addEventListener('click', handleWizardNext);

  // Date change triggers slots generation
  elements.bookingDateInput.addEventListener('change', (e) => {
    state.selectedDate = e.target.value;
    state.selectedTime = ''; // Reset selected time
    updateSummary();
    fetchAvailableSlots();
  });
}

// ----------------------------------------------------
// UI RENDERING
// ----------------------------------------------------

// Render Services in Landing Page Catalog
function renderServicesCatalog(services) {
  if (services.length === 0) {
    elements.servicesGrid.innerHTML = `
      <div style="grid-column: 1/-1; text-align: center; color: var(--text-muted); padding: 40px 0;">
        <i class="fa-regular fa-folder-open" style="font-size: 2rem; margin-bottom: 10px;"></i>
        <p>No services match this category.</p>
      </div>`;
    return;
  }

  elements.servicesGrid.innerHTML = services.map(service => `
    <div class="service-card">
      <div>
        <div class="service-header">
          <h3 class="service-name">${service.name}</h3>
          <span class="service-price">$${service.price}</span>
        </div>
        <p class="service-desc">${service.description}</p>
      </div>
      <div class="service-meta">
        <span class="service-duration"><i class="fa-regular fa-clock"></i> ${service.duration} mins</span>
        <button class="btn-card-book" onclick="quickBookService('${service.id}')">Book Now <i class="fa-solid fa-arrow-right"></i></button>
      </div>
    </div>
  `).join('');
}

// Render Stylists in landing showcase
function renderStylists(staff) {
  elements.stylistsGrid.innerHTML = staff.map(member => `
    <div class="stylist-card">
      <div class="stylist-img-container">
        <img src="${member.avatar}" alt="${member.name}" class="stylist-img" onerror="this.src='https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=300&h=300&fit=crop&q=80'">
        <div class="stylist-rating"><i class="fa-solid fa-star"></i> ${member.rating.toFixed(1)}</div>
      </div>
      <div class="stylist-info">
        <h3 class="stylist-name">${member.name}</h3>
        <p class="stylist-role">${member.role}</p>
        <p class="stylist-bio">${member.bio}</p>
      </div>
    </div>
  `).join('');
}

// Render services list inside the Booking Wizard
function renderWizardServices() {
  elements.wizardServicesList.innerHTML = state.services.map(service => {
    const isSelected = state.selectedServices.some(s => s.id === service.id);
    return `
      <div class="service-select-item ${isSelected ? 'selected' : ''}" data-service-id="${service.id}">
        <div class="select-checkbox">
          <i class="fa-solid fa-check"></i>
        </div>
        <div class="select-info">
          <div class="select-title">${service.name}</div>
          <div class="select-desc">${service.description}</div>
          <div class="select-duration"><i class="fa-regular fa-clock"></i> ${service.duration} mins</div>
        </div>
        <div class="select-price">$${service.price}</div>
      </div>
    `;
  }).join('');

  // Add click listeners to wizard service items
  elements.wizardServicesList.querySelectorAll('.service-select-item').forEach(item => {
    item.addEventListener('click', () => {
      const serviceId = item.dataset.serviceId;
      const service = state.services.find(s => s.id === serviceId);
      const isSelectedIdx = state.selectedServices.findIndex(s => s.id === serviceId);

      if (isSelectedIdx !== -1) {
        state.selectedServices.splice(isSelectedIdx, 1);
        item.classList.remove('selected');
      } else {
        state.selectedServices.push(service);
        item.classList.add('selected');
      }
      
      // If stylist select was complete, reset schedule because total duration changed
      if (state.selectedDate && state.selectedStylist) {
        state.selectedTime = '';
        fetchAvailableSlots();
      }

      updateSummary();
    });
  });
}

// Render stylist list inside the Booking Wizard
function renderWizardStylists() {
  elements.wizardStylistsList.innerHTML = state.staff.map(member => {
    const isSelected = state.selectedStylist && state.selectedStylist.id === member.id;
    return `
      <div class="stylist-select-card ${isSelected ? 'selected' : ''}" data-stylist-id="${member.id}">
        <img src="${member.avatar}" alt="${member.name}" class="stylist-select-avatar" onerror="this.src='https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=300&h=300&fit=crop&q=80'">
        <div class="stylist-select-info">
          <div class="stylist-select-name">${member.name}</div>
          <div class="stylist-select-role">${member.role}</div>
          <div class="stylist-select-rating">
            <i class="fa-solid fa-star"></i> ${member.rating.toFixed(1)} (${member.reviewsCount} reviews)
          </div>
        </div>
      </div>
    `;
  }).join('');

  // Add click listeners to wizard stylist items
  elements.wizardStylistsList.querySelectorAll('.stylist-select-card').forEach(card => {
    card.addEventListener('click', () => {
      const stylistId = card.dataset.stylistId;
      state.selectedStylist = state.staff.find(s => s.id === stylistId);
      
      // Update selected state class on UI cards
      elements.wizardStylistsList.querySelectorAll('.stylist-select-card').forEach(c => c.classList.remove('selected'));
      card.classList.add('selected');

      state.selectedTime = ''; // Reset selected slot
      updateSummary();
      
      if (state.selectedDate) {
        fetchAvailableSlots();
      }
    });
  });
}

// Fetch and Render Time Slots
async function fetchAvailableSlots() {
  if (!state.selectedDate || !state.selectedStylist) {
    elements.wizardSlotsGrid.innerHTML = `<div class="no-slots-message">Please select a date and stylist first.</div>`;
    return;
  }

  elements.wizardSlotsGrid.innerHTML = `
    <div style="grid-column: 1/-1; text-align: center; color: var(--text-muted); padding: 20px 0;">
      <i class="fa-solid fa-spinner fa-spin" style="color: var(--primary);"></i>
      <p style="margin-top: 5px; font-size: 0.8rem;">Calculating stylist schedules...</p>
    </div>`;

  try {
    const totalDuration = state.selectedServices.reduce((sum, s) => sum + s.duration, 0);
    const res = await fetch(`/api/slots?date=${state.selectedDate}&staffId=${state.selectedStylist.id}&duration=${totalDuration}`);
    const slots = await res.json();
    
    state.availableSlots = slots;
    renderTimeSlots(slots);
  } catch (error) {
    showToast('Failed to calculate stylist availability.', 'error');
  }
}

// Render Time Slots Grid
function renderTimeSlots(slots) {
  if (!slots || slots.length === 0) {
    elements.wizardSlotsGrid.innerHTML = `<div class="no-slots-message">No available timeslots for this stylist on this date. Please try another day.</div>`;
    return;
  }

  elements.wizardSlotsGrid.innerHTML = slots.map(slot => {
    // Convert 24h slot to 12h AM/PM for prettier customer visual
    const [hours, minutes] = slot.split(':').map(Number);
    const ampm = hours >= 12 ? 'PM' : 'AM';
    const hour12 = hours % 12 || 12;
    const readableTime = `${hour12}:${minutes.toString().padStart(2, '0')} ${ampm}`;
    const isSelected = state.selectedTime === slot;

    return `
      <button class="slot-btn ${isSelected ? 'selected' : ''}" data-slot-time="${slot}">${readableTime}</button>
    `;
  }).join('');

  // Add event listeners to slot buttons
  elements.wizardSlotsGrid.querySelectorAll('.slot-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      state.selectedTime = btn.dataset.slotTime;
      elements.wizardSlotsGrid.querySelectorAll('.slot-btn').forEach(b => b.classList.remove('selected'));
      btn.classList.add('selected');
      updateSummary();
    });
  });
}

// Update the booking summary panel
function updateSummary() {
  // Stylist
  elements.summaryStylist.textContent = state.selectedStylist ? state.selectedStylist.name : 'Select Stylist';
  
  // Date
  if (state.selectedDate) {
    const parts = state.selectedDate.split('-');
    const formattedDate = new Date(parts[0], parts[1] - 1, parts[2]).toLocaleDateString('en-US', {
      weekday: 'short', month: 'short', day: 'numeric', year: 'numeric'
    });
    elements.summaryDate.textContent = formattedDate;
  } else {
    elements.summaryDate.textContent = 'Select Date';
  }

  // Time
  if (state.selectedTime) {
    const [hours, minutes] = state.selectedTime.split(':').map(Number);
    const ampm = hours >= 12 ? 'PM' : 'AM';
    const hour12 = hours % 12 || 12;
    elements.summaryTime.textContent = `${hour12}:${minutes.toString().padStart(2, '0')} ${ampm}`;
  } else {
    elements.summaryTime.textContent = 'Select Time';
  }

  // Services list
  if (state.selectedServices.length > 0) {
    elements.summaryServicesList.innerHTML = state.selectedServices.map(s => `
      <li>${s.name} <span style="float:right;">$${s.price}</span></li>
    `).join('');
  } else {
    elements.summaryServicesList.innerHTML = `<li style="list-style:none; padding:0; margin:0; font-style:italic;">None</li>`;
  }

  // Calculations
  const totalPrice = state.selectedServices.reduce((sum, s) => sum + s.price, 0);
  const totalDuration = state.selectedServices.reduce((sum, s) => sum + s.duration, 0);

  elements.summaryDuration.textContent = `${totalDuration} mins`;
  elements.summaryPrice.textContent = `$${totalPrice.toFixed(2)}`;
}

// ----------------------------------------------------
// BOOKING WIZARD LOGIC & NAVIGATION
// ----------------------------------------------------

function openBookingModal() {
  resetBookingWizard();
  renderWizardServices();
  renderWizardStylists();
  elements.bookingModal.classList.add('active');
  document.body.style.overflow = 'hidden'; // Lock background scrolling
}

function closeBookingModal() {
  elements.bookingModal.classList.remove('active');
  document.body.style.overflow = 'auto'; // Release scroll
}

function quickBookService(serviceId) {
  openBookingModal();
  const service = state.services.find(s => s.id === serviceId);
  if (service) {
    state.selectedServices.push(service);
    updateSummary();
    renderWizardServices();
  }
}

function resetBookingWizard() {
  state.selectedServices = [];
  state.selectedStylist = null;
  state.selectedDate = '';
  state.selectedTime = '';
  state.currentStep = 1;
  
  elements.bookingDateInput.value = '';
  elements.contactForm.reset();
  elements.wizardSidebar.style.display = 'flex';
  elements.wizardFooter.style.display = 'flex';
  
  updateWizardPane();
  updateSummary();
}

function updateWizardPane() {
  // Update step progress highlights
  document.querySelectorAll('.progress-step').forEach(step => {
    const stepNum = parseInt(step.dataset.step);
    step.classList.remove('active', 'completed');
    if (stepNum === state.currentStep) {
      step.classList.add('active');
    } else if (stepNum < state.currentStep) {
      step.classList.add('completed');
    }
  });

  // Calculate Progress Fill percentage
  const totalSteps = 5;
  const progressPercent = ((state.currentStep - 1) / (totalSteps - 1)) * 100;
  elements.progressBarFill.style.width = `${progressPercent}%`;

  // Hide/Show Active Panes
  document.querySelectorAll('.wizard-pane').forEach(pane => {
    pane.classList.remove('active');
    if (parseInt(pane.dataset.pane) === state.currentStep) {
      pane.classList.add('active');
    }
  });

  // Handle buttons status
  elements.btnWizardBack.disabled = (state.currentStep === 1 || state.currentStep === 5);
  
  if (state.currentStep === 4) {
    elements.btnWizardNext.textContent = 'Request Booking';
  } else if (state.currentStep === 5) {
    elements.btnWizardNext.textContent = 'Done';
  } else {
    elements.btnWizardNext.textContent = 'Next';
  }
}

function handleWizardBack() {
  if (state.currentStep > 1 && state.currentStep < 5) {
    state.currentStep--;
    updateWizardPane();
  }
}

async function handleWizardNext() {
  // STEP 1 VALIDATION (Services)
  if (state.currentStep === 1) {
    if (state.selectedServices.length === 0) {
      showToast('Please select at least one salon service.', 'error');
      return;
    }
    state.currentStep = 2;
    updateWizardPane();
  }
  // STEP 2 VALIDATION (Stylist)
  else if (state.currentStep === 2) {
    if (!state.selectedStylist) {
      showToast('Please select a stylist.', 'error');
      return;
    }
    state.currentStep = 3;
    updateWizardPane();
  }
  // STEP 3 VALIDATION (Date & Time)
  else if (state.currentStep === 3) {
    if (!state.selectedDate) {
      showToast('Please select a booking date.', 'error');
      return;
    }
    if (!state.selectedTime) {
      showToast('Please select an available time slot.', 'error');
      return;
    }
    state.currentStep = 4;
    updateWizardPane();
  }
  // STEP 4 VALIDATION & SUBMIT
  else if (state.currentStep === 4) {
    if (!elements.contactForm.reportValidity()) {
      return; // Browser builds in required inputs validation
    }
    
    // Attempt submit booking
    const isSuccess = await submitBooking();
    if (isSuccess) {
      state.currentStep = 5;
      elements.wizardSidebar.style.display = 'none'; // Hide sidebar summary
      updateWizardPane();
    }
  }
  // STEP 5: CLOSE
  else if (state.currentStep === 5) {
    closeBookingModal();
  }
}

// Submit Booking to Backend API
async function submitBooking() {
  const payload = {
    customerName: document.getElementById('client-name').value.trim(),
    customerPhone: document.getElementById('client-phone').value.trim(),
    customerEmail: document.getElementById('client-email').value.trim(),
    notes: document.getElementById('client-notes').value.trim(),
    services: state.selectedServices.map(s => s.id),
    staffId: state.selectedStylist.id,
    date: state.selectedDate,
    time: state.selectedTime
  };

  elements.btnWizardNext.disabled = true;
  elements.btnWizardNext.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Registering...`;

  try {
    const res = await fetch('/api/bookings', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload)
    });

    if (res.ok) {
      const booking = await res.json();
      elements.receiptCode.textContent = booking.code;
      showToast('Booking request registered successfully!', 'success');
      return true;
    } else {
      const err = await res.json();
      showToast(err.error || 'Failed to request booking. Please try again.', 'error');
      return false;
    }
  } catch (error) {
    showToast('Network error during booking submission.', 'error');
    return false;
  } finally {
    elements.btnWizardNext.disabled = false;
    elements.btnWizardNext.textContent = state.currentStep === 4 ? 'Request Booking' : 'Next';
  }
}

// ----------------------------------------------------
// BOOKING STATUS TRACKER (CLIENT SIDE)
// ----------------------------------------------------
async function lookupBooking() {
  const code = elements.trackerInput.value.trim().toUpperCase();
  if (!code) {
    showToast('Please enter your reservation code.', 'error');
    return;
  }

  elements.btnSubmitTrack.disabled = true;
  elements.btnSubmitTrack.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Checking...`;

  try {
    const res = await fetch(`/api/bookings/${code}`);
    
    if (res.ok) {
      const booking = await res.json();
      
      // Update result details
      document.getElementById('result-code').textContent = booking.code;
      
      const statusBadge = document.getElementById('result-status');
      statusBadge.className = `status-badge ${booking.status.toLowerCase()}`;
      statusBadge.textContent = booking.status;
      
      document.getElementById('result-name').textContent = booking.customerName;
      document.getElementById('result-stylist').textContent = booking.staffName;
      
      // Format Date
      const parts = booking.date.split('-');
      const formattedDate = new Date(parts[0], parts[1] - 1, parts[2]).toLocaleDateString('en-US', {
        month: 'short', day: 'numeric', year: 'numeric'
      });
      document.getElementById('result-date').textContent = formattedDate;

      // Format Time
      const [hours, minutes] = booking.time.split(':').map(Number);
      const ampm = hours >= 12 ? 'PM' : 'AM';
      const hour12 = hours % 12 || 12;
      document.getElementById('result-time').textContent = `${hour12}:${minutes.toString().padStart(2, '0')} ${ampm}`;

      document.getElementById('result-price').textContent = `$${booking.totalPrice.toFixed(2)}`;
      document.getElementById('result-duration').textContent = `${booking.totalDuration} mins`;
      document.getElementById('result-services-list').textContent = booking.services.map(s => s.name).join(', ');

      elements.trackerResult.style.display = 'block';
      showToast('Booking matching record found.', 'success');
    } else {
      elements.trackerResult.style.display = 'none';
      showToast('Invalid confirmation code. Please check and try again.', 'error');
    }
  } catch (error) {
    showToast('Unable to check booking. Try again later.', 'error');
  } finally {
    elements.btnSubmitTrack.disabled = false;
    elements.btnSubmitTrack.textContent = 'Check Status';
  }
}

// ----------------------------------------------------
// TOAST NOTIFICATIONS UTIL
// ----------------------------------------------------
let toastTimeout;
function showToast(message, type = 'success') {
  clearTimeout(toastTimeout);
  
  elements.toastMessage.textContent = message;
  elements.toast.className = `toast active ${type}`;
  
  const icon = elements.toast.querySelector('i');
  if (type === 'success') {
    icon.className = 'fa-solid fa-circle-check';
  } else {
    icon.className = 'fa-solid fa-circle-exclamation';
  }

  toastTimeout = setTimeout(() => {
    elements.toast.classList.remove('active');
  }, 4000);
}
