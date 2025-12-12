/**
 * Sidebar Component
 * Handles sidebar loading, navigation, and user display
 */

class SidebarComponent {
  constructor() {
    this.sidebar = null;
    this.currentPage = this.getCurrentPage();
  }

  /**
   * Get current page from URL
   */
  getCurrentPage() {
    const path = window.location.pathname;
    if (path.includes('indicators.html')) return 'indicators';
    if (path.includes('statistics.html')) return 'statistics';
    if (path.includes('users.html')) return 'users';
    if (path.includes('sources.html')) return 'sources';
    return 'dashboard';
  }

  /**
   * Load sidebar HTML and initialize
   */
  async init() {
    try {
      // Load sidebar HTML
      const response = await fetch('/frontend/components/sidebar.html');
      const html = await response.text();
      
      // Insert sidebar into page
      document.body.insertAdjacentHTML('afterbegin', html);
      
      this.sidebar = document.getElementById('sidebar');
      
      // Initialize components
      this.setupEventListeners();
      this.updateActiveNavLink();
      this.updateUserDisplay();
      this.updateAdminSections();
      
      // Listen to auth events
      window.addEventListener('auth:login', () => this.handleAuthChange());
      window.addEventListener('auth:logout', () => this.handleAuthChange());
      
    } catch (error) {
      console.error('Failed to load sidebar:', error);
    }
  }

  /**
   * Setup event listeners
   */
  setupEventListeners() {
    // Sidebar toggle
    const toggleBtn = document.getElementById('sidebarToggle');
    if (toggleBtn) {
      toggleBtn.addEventListener('click', () => this.toggleCollapse());
    }

    // Mobile menu
    const mobileBtn = document.getElementById('mobileMenuBtn');
    const mobileOverlay = document.getElementById('mobileOverlay');
    
    if (mobileBtn) {
      mobileBtn.addEventListener('click', () => this.toggleMobileMenu());
      mobileBtn.style.display = window.innerWidth <= 768 ? 'flex' : 'none';
    }
    
    if (mobileOverlay) {
      mobileOverlay.addEventListener('click', () => this.closeMobileMenu());
    }

    // Handle window resize
    window.addEventListener('resize', () => {
      const mobileBtn = document.getElementById('mobileMenuBtn');
      if (mobileBtn) {
        mobileBtn.style.display = window.innerWidth <= 768 ? 'flex' : 'none';
      }
      if (window.innerWidth > 768) {
        this.closeMobileMenu();
      }
    });

    // Logout button
    const logoutBtn = document.getElementById('sidebarLogout');
    if (logoutBtn) {
      logoutBtn.addEventListener('click', () => this.handleLogout());
    }

    // Navigation links
    const navLinks = document.querySelectorAll('.nav-link');
    navLinks.forEach(link => {
      link.addEventListener('click', (e) => {
        if (window.innerWidth <= 768) {
          this.closeMobileMenu();
        }
      });
    });
  }

  /**
   * Toggle sidebar collapse
   */
  toggleCollapse() {
    document.body.classList.toggle('sidebar-collapsed');
    localStorage.setItem('sidebar-collapsed', document.body.classList.contains('sidebar-collapsed'));
  }

  /**
   * Toggle mobile menu
   */
  toggleMobileMenu() {
    this.sidebar?.classList.toggle('mobile-open');
    document.getElementById('mobileOverlay')?.classList.toggle('active');
  }

  /**
   * Close mobile menu
   */
  closeMobileMenu() {
    this.sidebar?.classList.remove('mobile-open');
    document.getElementById('mobileOverlay')?.classList.remove('active');
  }

  /**
   * Update active navigation link
   */
  updateActiveNavLink() {
    const navLinks = document.querySelectorAll('.nav-link');
    navLinks.forEach(link => {
      const page = link.getAttribute('data-page');
      if (page === this.currentPage) {
        link.classList.add('active');
      } else {
        link.classList.remove('active');
      }
    });
  }

  /**
   * Update user display
   */
  updateUserDisplay() {
    const auth = window.authService;
    
    // Update avatar
    const avatar = document.getElementById('userAvatar');
    if (avatar) {
      if (auth.isAuthenticated()) {
        const email = auth.getCurrentUser()?.email || '';
        avatar.textContent = email.charAt(0).toUpperCase();
      } else {
        avatar.textContent = '?';
      }
    }

    // Update username
    const userName = document.getElementById('userName');
    if (userName) {
      if (auth.isAuthenticated()) {
        const email = auth.getCurrentUser()?.email || 'User';
        userName.textContent = email;
      } else {
        userName.textContent = 'Not logged in';
      }
    }

    // Update role
    const userRole = document.getElementById('userRole');
    if (userRole) {
      if (auth.isAuthenticated()) {
        const role = auth.getCurrentUser()?.role || 'user';
        userRole.textContent = role.charAt(0).toUpperCase() + role.slice(1);
        userRole.className = `sidebar-user-role ${role.toLowerCase()}`;
      } else {
        userRole.textContent = 'Guest';
        userRole.className = 'sidebar-user-role';
      }
    }
  }

  /**
   * Update admin sections visibility
   */
  updateAdminSections() {
    const auth = window.authService;
    const adminSections = document.querySelectorAll('.admin-only');
    
    adminSections.forEach(section => {
      section.style.display = auth.hasAdminRole() ? '' : 'none';
    });
  }

  /**
   * Handle authentication change
   */
  handleAuthChange() {
    this.updateUserDisplay();
    this.updateAdminSections();
  }

  /**
   * Handle logout
   */
  handleLogout() {
    const auth = window.authService;
    auth.logout();
    window.location.href = '/frontend/index.html';
  }

  /**
   * Restore sidebar state
   */
  restoreState() {
    const collapsed = localStorage.getItem('sidebar-collapsed') === 'true';
    if (collapsed) {
      document.body.classList.add('sidebar-collapsed');
    }
  }
}

// Initialize sidebar when DOM is ready
document.addEventListener('DOMContentLoaded', async () => {
  const sidebar = new SidebarComponent();
  await sidebar.init();
  sidebar.restoreState();
});
