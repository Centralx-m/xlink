// ============================================================
// js/modules/navigation.js
// Navigation and Modal Controls
// ============================================================

// ============================================================
// LOAD COMPONENT
// ============================================================
export async function loadComponent(id, url) {
  try {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const html = await response.text();
    const container = document.getElementById(id);
    if (container) {
      container.innerHTML = html;
    }
    return true;
  } catch (error) {
    console.error(`Failed to load ${url}:`, error);
    return false;
  }
}

// ============================================================
// NAVIGATE TO PAGE
// ============================================================
export function navigateTo(page) {
  // Update footer active tab
  document.querySelectorAll('.footer-item').forEach(item => {
    item.classList.toggle('active', item.dataset.tab === page);
  });
  
  // Close sidebar on mobile
  closeSidebar();
}

// ============================================================
// MODAL CONTROLS
// ============================================================
export function showLoginModal() {
  const loginModal = document.getElementById('loginModal');
  const signupModal = document.getElementById('signupModal');
  if (loginModal) loginModal.classList.add('active');
  if (signupModal) signupModal.classList.remove('active');
}

export function showSignupModal() {
  const loginModal = document.getElementById('loginModal');
  const signupModal = document.getElementById('signupModal');
  if (signupModal) signupModal.classList.add('active');
  if (loginModal) loginModal.classList.remove('active');
}

export function closeAllModals() {
  document.getElementById('loginModal')?.classList.remove('active');
  document.getElementById('signupModal')?.classList.remove('active');
}

// Close modals on backdrop click
document.addEventListener('click', function(e) {
  if (e.target.classList.contains('auth-modal')) {
    closeAllModals();
  }
});

// Close buttons
document.getElementById('closeLoginModal')?.addEventListener('click', closeAllModals);
document.getElementById('closeSignupModal')?.addEventListener('click', closeAllModals);

// Switch between login and signup
document.getElementById('switchToSignup')?.addEventListener('click', function(e) {
  e.preventDefault();
  showSignupModal();
});
document.getElementById('switchToLogin')?.addEventListener('click', function(e) {
  e.preventDefault();
  showLoginModal();
});

// ============================================================
// SIDEBAR CONTROLS
// ============================================================
export function toggleSidebar() {
  const sidebar = document.getElementById('sidebarContainer');
  const overlay = document.getElementById('sidebarOverlay');
  if (sidebar) {
    sidebar.classList.toggle('open');
    overlay?.classList.toggle('active');
  }
}

export function closeSidebar() {
  const sidebar = document.getElementById('sidebarContainer');
  const overlay = document.getElementById('sidebarOverlay');
  if (sidebar) {
    sidebar.classList.remove('open');
    overlay?.classList.remove('active');
  }
}

// Hamburger button
document.addEventListener('click', function(e) {
  if (e.target.closest('.hamburger-btn')) {
    toggleSidebar();
  }
  if (e.target.closest('.sidebar-overlay')) {
    closeSidebar();
  }
});

// Password toggle
document.querySelectorAll('.toggle-password').forEach(btn => {
  btn.addEventListener('click', function() {
    const input = this.parentElement.querySelector('input');
    const icon = this.querySelector('i');
    if (input.type === 'password') {
      input.type = 'text';
      icon.className = 'fas fa-eye-slash';
    } else {
      input.type = 'password';
      icon.className = 'fas fa-eye';
    }
  });
});
