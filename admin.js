// Admin State Cache
const adminState = {
  bookings: [],
  services: [],
  staff: [],
  activeTab: 'dashboard',
  earningsChart: null,
  servicesChart: null
};

// Global Toast Elements
const toast = document.getElementById('toast');
const toastMessage = document.getElementById('toast-message');

// API URL Endpoints
const API = {
  stats: '/api/admin/stats',
  bookings: '/api/admin/bookings',
  services: '/api/services',
  staff: '/api/staff',
  bookingStatusUpdate: (id) => `/api/admin/bookings/${id}/status`,
  serviceManage: '/api/admin/services',
  serviceIdManage: (id) => `/api/admin/services/${id}`,
  staffManage: '/api/admin/staff',
  staffIdManage: (id) => `/api/admin/staff/${id}`
};

document.addEventListener('DOMContentLoaded', () => {
  setupSidebarNavigation();
  loadDashboardData();
  setupModalActionListeners();
});

// ----------------------------------------------------
// NAVIGATION SYSTEM
// ----------------------------------------------------
function setupSidebarNavigation() {
  document.querySelectorAll('.sidebar-item').forEach(item => {
    item.addEventListener('click', () => {
      const tabName = item.dataset.tab;
      
      // Update sidebar state
      document.querySelectorAll('.sidebar-item').forEach(i => i.classList.remove('active'));
      item.classList.add('active');

      // Update pane displays
      document.querySelectorAll('.tab-pane').forEach(pane => pane.classList.remove('active'));
      document.getElementById(`pane-${tabName}`).classList.add('active');

      adminState.activeTab = tabName;
      
      // Update page title
      const pageTitles = {
        dashboard: 'Executive Dashboard',
        bookings: 'Reservations Ledger',
        services: 'Service Offerings',
        staff: 'Stylist Roster'
      };
      document.getElementById('current-page-title').textContent = pageTitles[tabName];

      // Refresh corresponding tab data
      if (tabName === 'dashboard') {
        loadDashboardData();
      } else if (tabName === 'bookings') {
        loadBookings();
      } else if (tabName === 'services') {
        loadServices();
      } else if (tabName === 'staff') {
        loadStaff();
      }
    });
  });
}

// ----------------------------------------------------
// TABS LOADER FUNCTIONS
// ----------------------------------------------------

// Load Tab 1: Executive Analytics
async function loadDashboardData() {
  try {
    const res = await fetch(API.stats);
    const data = await res.json();

    // Render Stats
    document.getElementById('stat-revenue').textContent = `$${data.totalRevenue.toFixed(2)}`;
    document.getElementById('stat-bookings').textContent = data.totalBookings;
    document.getElementById('stat-pending').textContent = data.pendingBookings;
    document.getElementById('stat-stylists').textContent = data.activeStylists;

    // Render Charts
    renderEarningsChart(data.dailyEarnings);
    renderServicesDemandChart(data.serviceStats);
  } catch (error) {
    showToast('Failed to sync system statistics.', 'error');
  }
}

// Load Tab 2: Bookings List
async function loadBookings() {
  const tableBody = document.getElementById('bookings-table-body');
  tableBody.innerHTML = `
    <tr>
      <td colspan="8" style="text-align: center; color: var(--text-muted); padding: 40px 0;">
        <i class="fa-solid fa-spinner fa-spin"></i> Synchronizing ledger log...
      </td>
    </tr>`;

  try {
    const res = await fetch(API.bookings);
    adminState.bookings = await res.json();
    renderBookingsTable(adminState.bookings);
  } catch (error) {
    showToast('Failed to load bookings database.', 'error');
  }
}

// Load Tab 3: Services Catalogue
async function loadServices() {
  const tableBody = document.getElementById('services-table-body');
  tableBody.innerHTML = `
    <tr>
      <td colspan="7" style="text-align: center; color: var(--text-muted); padding: 40px 0;">
        <i class="fa-solid fa-spinner fa-spin"></i> Retrieving service models...
      </td>
    </tr>`;

  try {
    const res = await fetch(API.services);
    adminState.services = await res.json();
    renderServicesTable(adminState.services);
  } catch (error) {
    showToast('Failed to load service list.', 'error');
  }
}

// Load Tab 4: Stylists Roster
async function loadStaff() {
  const tableBody = document.getElementById('staff-table-body');
  tableBody.innerHTML = `
    <tr>
      <td colspan="6" style="text-align: center; color: var(--text-muted); padding: 40px 0;">
        <i class="fa-solid fa-spinner fa-spin"></i> Fetching stylists profiles...
      </td>
    </tr>`;

  try {
    const res = await fetch(API.staff);
    adminState.staff = await res.json();
    renderStaffTable(adminState.staff);
  } catch (error) {
    showToast('Failed to load stylists list.', 'error');
  }
}

// ----------------------------------------------------
// DATA RENDERING
// ----------------------------------------------------

function renderBookingsTable(bookings) {
  const tableBody = document.getElementById('bookings-table-body');
  
  if (bookings.length === 0) {
    tableBody.innerHTML = `
      <tr>
        <td colspan="8" style="text-align: center; color: var(--text-muted); padding: 40px 0;">
          <i class="fa-regular fa-calendar-times" style="font-size: 1.5rem; margin-bottom: 5px;"></i>
          <p>No customer reservations recorded.</p>
        </td>
      </tr>`;
    return;
  }

  tableBody.innerHTML = bookings.map(b => {
    const servicesList = b.services.map(s => s.name).join(', ');
    const dateFormatted = new Date(b.date + 'T00:00:00').toLocaleDateString('en-US', {
      month: 'short', day: 'numeric', year: 'numeric'
    });
    
    // Time formatted
    const [hours, minutes] = b.time.split(':').map(Number);
    const ampm = hours >= 12 ? 'PM' : 'AM';
    const hour12 = hours % 12 || 12;
    const timeFormatted = `${hour12}:${minutes.toString().padStart(2, '0')} ${ampm}`;

    // Conditional actions based on status
    let actionButtons = '';
    if (b.status === 'Pending') {
      actionButtons = `
        <button class="btn-action confirm" title="Confirm Booking" onclick="updateBookingStatus('${b.id}', 'Confirmed')"><i class="fa-solid fa-check"></i></button>
        <button class="btn-action cancel" title="Cancel Booking" onclick="updateBookingStatus('${b.id}', 'Cancelled')"><i class="fa-solid fa-xmark"></i></button>
      `;
    } else if (b.status === 'Confirmed') {
      actionButtons = `
        <button class="btn-action complete" title="Mark as Completed" onclick="updateBookingStatus('${b.id}', 'Completed')"><i class="fa-solid fa-square-check"></i></button>
        <button class="btn-action cancel" title="Cancel Booking" onclick="updateBookingStatus('${b.id}', 'Cancelled')"><i class="fa-solid fa-xmark"></i></button>
      `;
    } else {
      // Completed or Cancelled
      actionButtons = `<span style="font-size: 0.8rem; color: var(--text-muted);">No action</span>`;
    }

    return `
      <tr>
        <td class="text-gold">${b.code}</td>
        <td>
          <strong>${b.customerName}</strong>
          <div style="font-size: 0.75rem; color: var(--text-muted);">${b.customerPhone} | ${b.customerEmail}</div>
        </td>
        <td style="max-width: 200px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;" title="${servicesList}">${servicesList}</td>
        <td>${b.staffName}</td>
        <td>
          ${dateFormatted}
          <div style="font-size: 0.75rem; color: var(--text-muted);">${timeFormatted}</div>
        </td>
        <td>$${b.totalPrice.toFixed(2)}</td>
        <td><span class="status-pill ${b.status.toLowerCase()}">${b.status}</span></td>
        <td>
          <div class="actions-cell">${actionButtons}</div>
        </td>
      </tr>
    `;
  }).join('');
}

function renderServicesTable(services) {
  const tableBody = document.getElementById('services-table-body');
  
  if (services.length === 0) {
    tableBody.innerHTML = `
      <tr>
        <td colspan="7" style="text-align: center; color: var(--text-muted); padding: 40px 0;">No services configured.</td>
      </tr>`;
    return;
  }

  tableBody.innerHTML = services.map(s => `
    <tr>
      <td><code>${s.id}</code></td>
      <td style="font-weight: 600;">${s.name}</td>
      <td><span class="status-pill confirmed">${s.category}</span></td>
      <td><i class="fa-regular fa-clock"></i> ${s.duration} mins</td>
      <td class="text-gold">$${s.price.toFixed(2)}</td>
      <td style="max-width: 250px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;" title="${s.description}">${s.description}</td>
      <td>
        <div class="actions-cell">
          <button class="btn-action edit" onclick="openServiceModal('${s.id}')" title="Edit Service"><i class="fa-solid fa-pencil"></i></button>
          <button class="btn-action delete" onclick="deleteService('${s.id}')" title="Delete Service"><i class="fa-solid fa-trash"></i></button>
        </div>
      </td>
    </tr>
  `).join('');
}

function renderStaffTable(staff) {
  const tableBody = document.getElementById('staff-table-body');
  
  if (staff.length === 0) {
    tableBody.innerHTML = `
      <tr>
        <td colspan="6" style="text-align: center; color: var(--text-muted); padding: 40px 0;">No stylist profiles created.</td>
      </tr>`;
    return;
  }

  tableBody.innerHTML = staff.map(st => `
    <tr>
      <td><img src="${st.avatar}" alt="${st.name}" style="width:40px; height:40px; border-radius:50%; object-fit:cover; border: 1px solid var(--border-gold);" onerror="this.src='https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=300&h=300&fit=crop&q=80'"></td>
      <td style="font-weight: 600;">${st.name}</td>
      <td>${st.role}</td>
      <td><span class="status-pill completed">${st.specialty}</span></td>
      <td style="max-width: 250px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;" title="${st.bio}">${st.bio}</td>
      <td>
        <div class="actions-cell">
          <button class="btn-action edit" onclick="openStaffModal('${st.id}')" title="Edit Stylist"><i class="fa-solid fa-pencil"></i></button>
          <button class="btn-action delete" onclick="deleteStaff('${st.id}')" title="Delete Stylist"><i class="fa-solid fa-trash"></i></button>
        </div>
      </td>
    </tr>
  `).join('');
}

// ----------------------------------------------------
// BOOKING OPERATIONS (STATUS UPDATES)
// ----------------------------------------------------
async function updateBookingStatus(id, newStatus) {
  try {
    const res = await fetch(API.bookingStatusUpdate(id), {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ status: newStatus })
    });

    if (res.ok) {
      showToast(`Booking updated to ${newStatus}.`, 'success');
      loadBookings();
    } else {
      const err = await res.json();
      showToast(err.error || 'Failed to update booking status.', 'error');
    }
  } catch (error) {
    showToast('Network error during status transition.', 'error');
  }
}

// ----------------------------------------------------
// SERVICES CRUD LOGIC
// ----------------------------------------------------
function openServiceModal(id = null) {
  const modal = document.getElementById('service-modal');
  const title = document.getElementById('service-modal-title');
  const form = document.getElementById('service-form');
  
  form.reset();
  
  if (id) {
    title.textContent = 'Edit Service';
    const s = adminState.services.find(item => item.id === id);
    if (s) {
      document.getElementById('service-id-field').value = s.id;
      document.getElementById('service-name-field').value = s.name;
      document.getElementById('service-category-field').value = s.category;
      document.getElementById('service-price-field').value = s.price;
      document.getElementById('service-duration-field').value = s.duration;
      document.getElementById('service-desc-field').value = s.description;
    }
  } else {
    title.textContent = 'Add New Service';
    document.getElementById('service-id-field').value = '';
  }

  modal.classList.add('active');
}

function closeServiceModal() {
  document.getElementById('service-modal').classList.remove('active');
}

async function saveService() {
  const form = document.getElementById('service-form');
  if (!form.reportValidity()) return;

  const id = document.getElementById('service-id-field').value;
  const payload = {
    name: document.getElementById('service-name-field').value.trim(),
    category: document.getElementById('service-category-field').value,
    price: parseFloat(document.getElementById('service-price-field').value),
    duration: parseInt(document.getElementById('service-duration-field').value),
    description: document.getElementById('service-desc-field').value.trim()
  };

  const url = id ? API.serviceIdManage(id) : API.serviceManage;
  const method = id ? 'PUT' : 'POST';

  try {
    const res = await fetch(url, {
      method,
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload)
    });

    if (res.ok) {
      showToast(id ? 'Service profile updated.' : 'New service registered.', 'success');
      closeServiceModal();
      loadServices();
    } else {
      showToast('Failed to save service.', 'error');
    }
  } catch (error) {
    showToast('Network error during save operation.', 'error');
  }
}

async function deleteService(id) {
  if (!confirm('Are you sure you want to delete this service? All existing customer quotes for this service will lose reference.')) return;

  try {
    const res = await fetch(API.serviceIdManage(id), {
      method: 'DELETE'
    });

    if (res.ok) {
      showToast('Service deleted from catalogue.', 'success');
      loadServices();
    } else {
      showToast('Failed to delete service.', 'error');
    }
  } catch (error) {
    showToast('Network error during deletion.', 'error');
  }
}

// ----------------------------------------------------
// STYLISTS CRUD LOGIC
// ----------------------------------------------------
function openStaffModal(id = null) {
  const modal = document.getElementById('staff-modal');
  const title = document.getElementById('staff-modal-title');
  const form = document.getElementById('staff-form');
  
  form.reset();

  if (id) {
    title.textContent = 'Edit Stylist Profile';
    const st = adminState.staff.find(item => item.id === id);
    if (st) {
      document.getElementById('staff-id-field').value = st.id;
      document.getElementById('staff-name-field').value = st.name;
      document.getElementById('staff-role-field').value = st.role;
      document.getElementById('staff-specialty-field').value = st.specialty;
      document.getElementById('staff-avatar-field').value = st.avatar;
      document.getElementById('staff-bio-field').value = st.bio;
    }
  } else {
    title.textContent = 'Create Stylist Profile';
    document.getElementById('staff-id-field').value = '';
  }

  modal.classList.add('active');
}

function closeStaffModal() {
  document.getElementById('staff-modal').classList.remove('active');
}

async function saveStaff() {
  const form = document.getElementById('staff-form');
  if (!form.reportValidity()) return;

  const id = document.getElementById('staff-id-field').value;
  const payload = {
    name: document.getElementById('staff-name-field').value.trim(),
    role: document.getElementById('staff-role-field').value.trim(),
    specialty: document.getElementById('staff-specialty-field').value.trim(),
    avatar: document.getElementById('staff-avatar-field').value.trim(),
    bio: document.getElementById('staff-bio-field').value.trim()
  };

  const url = id ? API.staffIdManage(id) : API.staffManage;
  const method = id ? 'PUT' : 'POST';

  try {
    const res = await fetch(url, {
      method,
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload)
    });

    if (res.ok) {
      showToast(id ? 'Stylist profile updated.' : 'Stylist successfully hired.', 'success');
      closeStaffModal();
      loadStaff();
    } else {
      showToast('Failed to save stylist profile.', 'error');
    }
  } catch (error) {
    showToast('Network error during stylist save.', 'error');
  }
}

async function deleteStaff(id) {
  if (!confirm('Are you sure you want to remove this stylist from the staff list? Schedule slots will be closed.')) return;

  try {
    const res = await fetch(API.staffIdManage(id), {
      method: 'DELETE'
    });

    if (res.ok) {
      showToast('Stylist profile removed from roster.', 'success');
      loadStaff();
    } else {
      showToast('Failed to delete stylist profile.', 'error');
    }
  } catch (error) {
    showToast('Network error during removal.', 'error');
  }
}

// Setup Event Listeners on buttons inside modals
function setupModalActionListeners() {
  // Service Actions
  document.getElementById('btn-add-service').addEventListener('click', () => openServiceModal());
  document.getElementById('btn-save-service').addEventListener('click', saveService);

  // Stylist Actions
  document.getElementById('btn-add-staff').addEventListener('click', () => openStaffModal());
  document.getElementById('btn-save-staff').addEventListener('click', saveStaff);
}

// ----------------------------------------------------
// CHART RENDERING UTILITIES (CHART.JS)
// ----------------------------------------------------
function renderEarningsChart(earningsData) {
  const ctx = document.getElementById('earnings-chart').getContext('2d');
  
  if (adminState.earningsChart) {
    adminState.earningsChart.destroy();
  }

  const labels = earningsData.map(e => e.date);
  const dataValues = earningsData.map(e => e.earnings);

  adminState.earningsChart = new Chart(ctx, {
    type: 'line',
    data: {
      labels,
      datasets: [{
        label: 'Daily Revenue ($)',
        data: dataValues,
        borderColor: '#D4AF37',
        backgroundColor: 'rgba(212, 175, 55, 0.1)',
        borderWidth: 2,
        tension: 0.3,
        fill: true
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          labels: { color: '#F4F4F3', font: { family: 'Inter' } }
        }
      },
      scales: {
        x: {
          grid: { color: 'rgba(255, 255, 255, 0.05)' },
          ticks: { color: '#9E9E9C' }
        },
        y: {
          grid: { color: 'rgba(255, 255, 255, 0.05)' },
          ticks: { color: '#9E9E9C' },
          beginAtZero: true
        }
      }
    }
  });
}

function renderServicesDemandChart(serviceCounts) {
  const ctx = document.getElementById('services-chart').getContext('2d');
  
  if (adminState.servicesChart) {
    adminState.servicesChart.destroy();
  }

  // Fallback if no counts available
  if (serviceCounts.length === 0) {
    serviceCounts = [{ name: 'No Services Booked', count: 0 }];
  }

  const labels = serviceCounts.map(s => s.name);
  const counts = serviceCounts.map(s => s.count);

  adminState.servicesChart = new Chart(ctx, {
    type: 'bar',
    data: {
      labels,
      datasets: [{
        label: 'Reservation Units',
        data: counts,
        backgroundColor: 'rgba(212, 175, 55, 0.75)',
        borderColor: '#D4AF37',
        borderWidth: 1
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          display: false // only 1 dataset, title is fine
        }
      },
      scales: {
        x: {
          grid: { display: false },
          ticks: { color: '#9E9E9C', maxRotation: 45, minRotation: 45 }
        },
        y: {
          grid: { color: 'rgba(255, 255, 255, 0.05)' },
          ticks: { color: '#9E9E9C', stepSize: 1 },
          beginAtZero: true
        }
      }
    }
  });
}

// ----------------------------------------------------
// TOAST MESSAGE UTIL
// ----------------------------------------------------
let toastTimeout;
function showToast(message, type = 'success') {
  clearTimeout(toastTimeout);
  
  toastMessage.textContent = message;
  toast.className = `toast active ${type}`;
  
  const icon = toast.querySelector('i');
  if (type === 'success') {
    icon.className = 'fa-solid fa-circle-check';
  } else {
    icon.className = 'fa-solid fa-circle-exclamation';
  }

  toastTimeout = setTimeout(() => {
    toast.classList.remove('active');
  }, 4000);
}
