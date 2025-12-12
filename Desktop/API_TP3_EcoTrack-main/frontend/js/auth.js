/**
 * Authentication Module
 * Handles user authentication, token management, and role-based access
 */

const AUTH_CONFIG = {
  TOKEN_KEY: 'ecotrack_token',
  API_BASE: window.location.origin || 'http://localhost:8000'
};

class AuthService {
  constructor() {
    this.token = localStorage.getItem(AUTH_CONFIG.TOKEN_KEY) || null;
    this.claims = null;
    this.isAdmin = false;
    this.currentUser = null;
    
    if (this.token) {
      this.updateClaims();
    }
  }

  /**
   * Decode JWT token and extract claims
   */
  decodeToken(token) {
    try {
      const [, payload] = token.split('.');
      const decoded = atob(payload.replace(/-/g, '+').replace(/_/g, '/'));
      return JSON.parse(decoded);
    } catch {
      return null;
    }
  }

  /**
   * Update claims from current token
   */
  updateClaims() {
    if (!this.token) {
      this.claims = null;
      this.isAdmin = false;
      this.currentUser = null;
      return;
    }

    this.claims = this.decodeToken(this.token);
    if (this.claims) {
      const role = this.claims.role || 'user';
      this.isAdmin = role.toLowerCase() === 'admin';
      this.currentUser = {
        email: this.claims.sub,
        role: role
      };
    }
  }

  /**
   * Login with email and password
   */
  async login(email, password) {
    const response = await fetch(`${AUTH_CONFIG.API_BASE}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });

    if (!response.ok) {
      const detail = await response.json().catch(() => ({}));
      throw new Error(detail.detail || 'Authentication failed');
    }

    const data = await response.json();
    this.token = data.access_token;
    localStorage.setItem(AUTH_CONFIG.TOKEN_KEY, this.token);
    this.updateClaims();
    
    // Dispatch event for other components
    window.dispatchEvent(new CustomEvent('auth:login', { detail: this.currentUser }));
    
    return this.currentUser;
  }

  /**
   * Register a new user
   */
  async register(email, password, role = 'user') {
    const response = await fetch(`${AUTH_CONFIG.API_BASE}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, role }),
    });

    if (!response.ok) {
      const detail = await response.json().catch(() => ({}));
      throw new Error(detail.detail || 'Registration failed');
    }

    return await response.json();
  }

  /**
   * Logout current user
   */
  logout() {
    this.token = null;
    this.claims = null;
    this.isAdmin = false;
    this.currentUser = null;
    localStorage.removeItem(AUTH_CONFIG.TOKEN_KEY);
    
    // Dispatch event for other components
    window.dispatchEvent(new Event('auth:logout'));
  }

  /**
   * Get authorization headers
   */
  getAuthHeaders() {
    return this.token 
      ? { Authorization: `Bearer ${this.token}` }
      : {};
  }

  /**
   * Make authenticated API request
   */
  async authFetch(url, options = {}) {
    const response = await fetch(url, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...options.headers,
        ...this.getAuthHeaders(),
      },
    });

    if (!response.ok) {
      const detail = await response.json().catch(() => ({}));
      throw new Error(detail.detail || response.statusText);
    }

    return response;
  }

  /**
   * Check if user is authenticated
   */
  isAuthenticated() {
    return !!this.token && !!this.claims;
  }

  /**
   * Check if user has admin role
   */
  hasAdminRole() {
    return this.isAdmin;
  }

  /**
   * Get current user info
   */
  getCurrentUser() {
    return this.currentUser;
  }

  /**
   * Require authentication (redirect to login)
   */
  requireAuth() {
    if (!this.isAuthenticated()) {
      window.location.href = '/frontend/index.html';
      return false;
    }
    return true;
  }

  /**
   * Require admin role (redirect to dashboard)
   */
  requireAdmin() {
    if (!this.requireAuth()) return false;
    
    if (!this.hasAdminRole()) {
      window.location.href = '/frontend/index.html';
      return false;
    }
    return true;
  }
}

// Create singleton instance
const authService = new AuthService();

// Export for use in modules
window.authService = authService;
