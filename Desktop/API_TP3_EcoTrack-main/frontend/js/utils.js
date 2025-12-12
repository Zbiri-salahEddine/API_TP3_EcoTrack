/**
 * Utility Functions
 * Shared utilities for all pages
 */

const Utils = {
  
  /**
   * Format date to readable string
   */
  formatDate(date) {
    if (!date) return '—';
    return new Date(date).toLocaleString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  },

  /**
   * Build query string from params object
   */
  buildQuery(params) {
    const searchParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        searchParams.append(key, value);
      }
    });
    const queryString = searchParams.toString();
    return queryString ? `?${queryString}` : '';
  },

  /**
   * Show toast notification
   */
  showToast(message, type = 'info', duration = 3000) {
    const container = this.getToastContainer();
    
    const toast = document.createElement('div');
    toast.className = `toast toast-${type} slide-in`;
    
    const icons = {
      success: '✓',
      error: '✗',
      warning: '⚠',
      info: 'ℹ'
    };
    
    toast.innerHTML = `
      <div class="toast-icon">${icons[type] || icons.info}</div>
      <div class="toast-content">
        <div class="toast-message">${message}</div>
      </div>
      <button class="toast-close" onclick="this.parentElement.remove()">×</button>
    `;
    
    container.appendChild(toast);
    
    // Auto remove after duration
    setTimeout(() => {
      toast.style.opacity = '0';
      setTimeout(() => toast.remove(), 300);
    }, duration);
  },

  /**
   * Get or create toast container
   */
  getToastContainer() {
    let container = document.getElementById('toastContainer');
    if (!container) {
      container = document.createElement('div');
      container.id = 'toastContainer';
      container.className = 'toast-container';
      document.body.appendChild(container);
    }
    return container;
  },

  /**
   * Show loading state
   */
  showLoading(element) {
    if (!element) return;
    element.classList.add('loading');
    element.disabled = true;
  },

  /**
   * Hide loading state
   */
  hideLoading(element) {
    if (!element) return;
    element.classList.remove('loading');
    element.disabled = false;
  },

  /**
   * Confirm dialog
   */
  confirm(message) {
    return window.confirm(message);
  },

  /**
   * Debounce function
   */
  debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
      const later = () => {
        clearTimeout(timeout);
        func(...args);
      };
      clearTimeout(timeout);
      timeout = setTimeout(later, wait);
    };
  },

  /**
   * Get form data as object
   */
  getFormData(form) {
    const formData = new FormData(form);
    return Object.fromEntries(formData);
  },

  /**
   * Reset form
   */
  resetForm(form) {
    if (form) {
      form.reset();
    }
  },

  /**
   * Validate email
   */
  isValidEmail(email) {
    const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return re.test(email);
  },

  /**
   * Truncate text
   */
  truncate(text, length = 50) {
    if (!text || text.length <= length) return text;
    return text.substring(0, length) + '...';
  },

  /**
   * Format number with commas
   */
  formatNumber(num) {
    return num?.toLocaleString() || '0';
  },

  /**
   * Get API base URL
   */
  getApiBase() {
    return window.location.origin || 'http://localhost:8000';
  },

  /**
   * Handle API error
   */
  handleApiError(error, showToast = true) {
    console.error('API Error:', error);
    const message = error.message || 'An error occurred';
    if (showToast) {
      this.showToast(message, 'error');
    }
    return message;
  },

  /**
   * Check if user is on mobile
   */
  isMobile() {
    return window.innerWidth <= 768;
  },

  /**
   * Scroll to top
   */
  scrollToTop(smooth = true) {
    window.scrollTo({
      top: 0,
      behavior: smooth ? 'smooth' : 'auto'
    });
  },

  /**
   * Copy to clipboard
   */
  async copyToClipboard(text) {
    try {
      await navigator.clipboard.writeText(text);
      this.showToast('Copied to clipboard!', 'success', 2000);
      return true;
    } catch (err) {
      this.showToast('Failed to copy', 'error');
      return false;
    }
  },

  /**
   * Download as JSON
   */
  downloadJSON(data, filename = 'data.json') {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  },

  /**
   * Download as CSV
   */
  downloadCSV(data, filename = 'data.csv') {
    if (!data || data.length === 0) return;
    
    const headers = Object.keys(data[0]);
    const csv = [
      headers.join(','),
      ...data.map(row => headers.map(header => 
        JSON.stringify(row[header] || '')
      ).join(','))
    ].join('\n');
    
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }
};

// Make utilities globally available
window.Utils = Utils;
