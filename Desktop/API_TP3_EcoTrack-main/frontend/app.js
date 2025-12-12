const API_BASE = window.location.origin || 'http://localhost:8000';

const selectors = {
  loginForm: document.getElementById('login-form'),
  loginFeedback: document.getElementById('login-feedback'),
  registerForm: document.getElementById('register-form'),
  registerFeedback: document.getElementById('register-feedback'),
  logoutBtn: document.getElementById('logout-btn'),
  currentUser: document.getElementById('current-user'),
  apiStatus: document.getElementById('api-status'),
  filtersForm: document.getElementById('filters-form'),
  refreshIndicators: document.getElementById('refresh-indicators'),
  indicatorsBody: document.getElementById('indicators-body'),
  createIndicatorForm: document.getElementById('create-indicator-form'),
  averagesForm: document.getElementById('averages-form'),
  fetchAveragesBtn: document.getElementById('fetch-averages'),
  averagesBody: document.getElementById('averages-body'),
  trendForm: document.getElementById('trend-form'),
  fetchTrendBtn: document.getElementById('fetch-trend'),
  trendBody: document.getElementById('trend-body'),
  usersBody: document.getElementById('users-body'),
  refreshUsersBtn: document.getElementById('refresh-users'),
  adminSections: document.querySelectorAll('[data-role="admin-only"]'),
  sourcesContainer: document.getElementById('sources-container'),
  refreshSourcesBtn: document.getElementById('refresh-sources'),
};

const state = {
  token: localStorage.getItem('ecotrack_token') || null,
  claims: null,
  isAdmin: false,
  charts: {
    averages: null,
    trend: null,
  },
};

const setApiStatus = (status, ok = true) => {
  selectors.apiStatus.textContent = `API: ${status}`;
  selectors.apiStatus.className = ok ? 'badge success' : 'badge danger';
};

const setFeedback = (element, message, type = 'info') => {
  if (!element) return;
  element.textContent = message;
  element.className = `feedback ${
    type === 'success' ? 'success' : type === 'error' ? 'error' : 'muted'
  }`;
};

const fillLoginForm = (email = '', password = '') => {
  if (!selectors.loginForm) return;
  const emailField = selectors.loginForm.querySelector('[name="email"]');
  const passwordField = selectors.loginForm.querySelector('[name="password"]');
  if (emailField) emailField.value = email;
  if (passwordField) passwordField.value = password;
};

const decodeToken = (token) => {
  try {
    const [, payload] = token.split('.');
    const decoded = atob(payload.replace(/-/g, '+').replace(/_/g, '/'));
    return JSON.parse(decoded);
  } catch {
    return null;
  }
};

const updateUserInfo = () => {
  if (state.token) {
    state.claims = decodeToken(state.token);
    const role = state.claims?.role || 'user';
    selectors.currentUser.textContent = state.claims
      ? `${state.claims.sub} (${role})`
      : 'User';
    state.isAdmin = role.toLowerCase() === 'admin';
  } else {
    state.claims = null;
    state.isAdmin = false;
    selectors.currentUser.textContent = 'Not logged in';
  }
  toggleAdminSections();
};

const toggleAdminSections = () => {
  const display = state.isAdmin ? '' : 'none';
  selectors.adminSections.forEach((section) => {
    section.style.display = display;
  });
  if (state.isAdmin) {
    document.body.classList.add('admin-user');
  } else {
    document.body.classList.remove('admin-user');
  }
  if (!state.isAdmin && selectors.usersBody) {
    selectors.usersBody.innerHTML =
      '<tr><td colspan="6" class="empty">Admin required</td></tr>';
  }
};

const authHeaders = () =>
  state.token
    ? {
        Authorization: `Bearer ${state.token}`,
      }
    : {};

const authFetch = async (url, options = {}) => {
  const response = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
      ...authHeaders(),
    },
  });
  if (!response.ok) {
    const detail = await response.json().catch(() => ({}));
    throw new Error(detail.detail || response.statusText);
  }
  return response;
};

const buildQuery = (params) => {
  const searchParams = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      searchParams.append(key, value);
    }
  });
  const queryString = searchParams.toString();
  return queryString ? `?${queryString}` : '';
};

const formatDate = (date) =>
  date ? new Date(date).toLocaleString('en-US') : '—';

const renderIndicators = (items) => {
  if (!items.length) {
    selectors.indicatorsBody.innerHTML =
      '<tr><td colspan="7" class="muted">No data</td></tr>';
    return;
  }
  selectors.indicatorsBody.innerHTML = items
    .map(
      (item) => `
        <tr>
            <td>${item.id}</td>
            <td>${item.type}</td>
            <td>${item.value}</td>
            <td>${item.unit}</td>
            <td>${formatDate(item.timestamp)}</td>
            <td>${item.zone?.name || item.zone_id}</td>
            <td>${item.source?.name || item.source_id || '—'}</td>
        </tr>`
    )
    .join('');
};

const renderUsers = (users) => {
  if (!selectors.usersBody) return;
  if (!users.length) {
    selectors.usersBody.innerHTML =
      '<tr><td colspan="6" class="empty">No users</td></tr>';
    return;
  }
  selectors.usersBody.innerHTML = users
    .map((user) => {
      const isActive = !!user.is_active;
      const targetRole = user.role === 'user' ? 'admin' : 'user';
      return `
        <tr>
          <td>${user.id}</td>
          <td>${user.email}</td>
          <td>${user.role}</td>
          <td>${isActive ? 'Yes' : 'No'}</td>
          <td>${formatDate(user.created_at)}</td>
          <td class="actions">
            <button data-action="role" data-id="${user.id}" data-role="${targetRole}" class="btn-action">
              ${targetRole === 'admin' ? 'Promote' : 'Demote'}
            </button>
            <button data-action="toggle" data-id="${user.id}" data-active="${
        isActive ? '0' : '1'
      }" class="btn-action">
              ${isActive ? 'Disable' : 'Enable'}
            </button>
            <button data-action="delete" data-id="${user.id}" class="btn-action danger">
              Delete
            </button>
          </td>
        </tr>`;
    })
    .join('');
};

const renderTable = (items, columns) => {
  if (!items.length) {
    return '<tr><td colspan="' + columns + '" class="muted">No data</td></tr>';
  }
  return items.join('');
};

const fetchIndicators = async () => {
  try {
    const data = Object.fromEntries(new FormData(selectors.filtersForm));
    const query = buildQuery(data);
    const response = await authFetch(`${API_BASE}/indicators${query}`);
    const items = await response.json();
    renderIndicators(items);
    console.log(`Loaded ${items.length} indicators.`);
  } catch (error) {
    console.error(`Indicators error: ${error.message}`);
  }
};

const fetchUsers = async () => {
  if (!state.isAdmin) {
    return;
  }
  try {
    const response = await authFetch(`${API_BASE}/users/?limit=100`);
    const users = await response.json();
    renderUsers(users);
    console.log(`Loaded ${users.length} users.`);
  } catch (error) {
    console.error(`Users error: ${error.message}`);
  }
};

const performLogin = async ({ email, password }) => {
  if (!email || !password) {
    setFeedback(selectors.loginFeedback, 'Email and password required.', 'error');
    return;
  }
  setFeedback(selectors.loginFeedback, 'Logging in...', 'info');
  try {
    const response = await fetch(`${API_BASE}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    if (!response.ok) {
      const detail = await response.json().catch(() => ({}));
      throw new Error(detail.detail || 'Authentication failed');
    }
    const data = await response.json();
    state.token = data.access_token;
    localStorage.setItem('ecotrack_token', state.token);
    updateUserInfo();
    console.log('Authentication successful.');
    setFeedback(selectors.loginFeedback, 'Logged in successfully.', 'success');
    await fetchIndicators();
    if (state.isAdmin) {
      await fetchUsers();
    }
  } catch (error) {
    console.error(`Login error: ${error.message}`);
    setFeedback(selectors.loginFeedback, `Failed: ${error.message}`, 'error');
  }
};

const login = async (event) => {
  event.preventDefault();
  const formData = new FormData(event.target);
  const credentials = Object.fromEntries(formData);
  await performLogin(credentials);
};

const registerUser = async (event) => {
  event.preventDefault();
  const payload = Object.fromEntries(new FormData(event.target));
  const credentials = { email: payload.email, password: payload.password };
  setFeedback(selectors.registerFeedback, 'Creating account...', 'info');
  try {
    const response = await fetch(`${API_BASE}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!response.ok) {
      const detail = await response.json().catch(() => ({}));
      throw new Error(detail.detail || 'Registration failed');
    }
    console.log(`Account ${payload.email} created. Auto-login...`);
    setFeedback(
      selectors.registerFeedback,
      'Account created, logging in...',
      'success'
    );
    fillLoginForm(credentials.email, credentials.password);
    await performLogin(credentials);
    event.target.reset();
    selectors.registerForm.querySelector('[name="role"]').value = 'user';
  } catch (error) {
    console.error(`Registration error: ${error.message}`);
    setFeedback(selectors.registerFeedback, `Failed: ${error.message}`, 'error');
  }
};

const logout = () => {
  state.token = null;
  localStorage.removeItem('ecotrack_token');
  updateUserInfo();
  console.log('Logged out.');
  setFeedback(selectors.loginFeedback, 'Logged out.', 'muted');
  selectors.indicatorsBody.innerHTML =
    '<tr><td colspan="7" class="muted">No data</td></tr>';
};

const createIndicator = async (event) => {
  event.preventDefault();
  const payload = Object.fromEntries(new FormData(event.target));
  if (!state.token) {
    console.error('Login required to create indicator.');
    return;
  }
  try {
    const response = await authFetch(`${API_BASE}/indicators/`, {
      method: 'POST',
      body: JSON.stringify({
        ...payload,
        value: Number(payload.value),
        zone_id: Number(payload.zone_id),
        source_id: payload.source_id ? Number(payload.source_id) : undefined,
      }),
    });
    const data = await response.json();
    console.log(`Indicator ${data.id} created.`);
    event.target.reset();
    await fetchIndicators();
  } catch (error) {
    console.error(`Creation error: ${error.message}`);
  }
};

const updateUser = async (userId, payload) => {
  await authFetch(`${API_BASE}/users/${userId}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
};

const deleteUser = async (userId) => {
  await authFetch(`${API_BASE}/users/${userId}`, {
    method: 'DELETE',
  });
};

const handleUserAction = async (event) => {
  if (!state.isAdmin) return;
  const button = event.target.closest('button[data-action]');
  if (!button) return;
  const { action, id, role, active } = button.dataset;
  try {
    if (action === 'role') {
      await updateUser(id, { role });
      console.log(`User ${id} updated (role ${role}).`);
    } else if (action === 'toggle') {
      await updateUser(id, { is_active: active === '1' });
      console.log(`User ${id} ${active === '1' ? 'enabled' : 'disabled'}.`);
    } else if (action === 'delete') {
      if (confirm('Delete this user?')) {
        await deleteUser(id);
        console.log(`User ${id} deleted.`);
      }
    }
    await fetchUsers();
  } catch (error) {
    console.error(`User action error: ${error.message}`);
  }
};

const fetchAverages = async () => {
  if (!state.token) {
    console.error('Login required for statistics.');
    return;
  }
  const params = Object.fromEntries(new FormData(selectors.averagesForm));
  try {
    const response = await authFetch(
      `${API_BASE}/stats/averages${buildQuery(params)}`
    );
    const items = await response.json();
    selectors.averagesBody.innerHTML = renderTable(
      items.map(
        (item) => `
          <tr>
            <td>${item.zone_name}</td>
            <td>${item.indicator_type}</td>
            <td>${item.average_value}</td>
            <td>${item.unit}</td>
            <td>${item.count}</td>
          </tr>`
      ),
      5
    );
    renderAveragesChart(items);
    console.log('Averages calculated.');
  } catch (error) {
    console.error(`Averages error: ${error.message}`);
  }
};

const renderAveragesChart = (items) => {
  if (!items.length) return;
  
  const ctx = document.getElementById('averages-chart');
  if (!ctx) return;

  const labels = items.map(item => `${item.zone_name} - ${item.indicator_type}`);
  const data = items.map(item => item.average_value);
  
  if (state.charts.averages) {
    state.charts.averages.destroy();
  }

  state.charts.averages = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: labels,
      datasets: [{
        label: 'Average Value',
        data: data,
        backgroundColor: 'rgba(16, 185, 129, 0.7)',
        borderColor: 'rgba(16, 185, 129, 1)',
        borderWidth: 2,
        borderRadius: 4,
        hoverBackgroundColor: 'rgba(16, 185, 129, 0.9)',
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          display: true,
          labels: { font: { size: 12 }, color: '#111827' }
        }
      },
      scales: {
        y: {
          beginAtZero: true,
          ticks: { color: '#6b7280' },
          grid: { color: '#e5e7eb' }
        },
        x: {
          ticks: { color: '#6b7280' },
          grid: { color: '#e5e7eb' }
        }
      }
    }
  });
};

const fetchTrend = async () => {
  if (!state.token) {
    console.error('Login required for trends.');
    return;
  }
  const params = Object.fromEntries(new FormData(selectors.trendForm));
  if (!params.type) {
    console.error('Indicator type is required.');
    return;
  }
  try {
    const response = await authFetch(
      `${API_BASE}/stats/trend${buildQuery(params)}`
    );
    const items = await response.json();
    selectors.trendBody.innerHTML = renderTable(
      items.map(
        (item) => `
          <tr>
            <td>${item.period}</td>
            <td>${item.average_value}</td>
            <td>${item.unit}</td>
            <td>${item.count}</td>
          </tr>`
      ),
      4
    );
    renderTrendChart(items);
    console.log('Trends calculated.');
  } catch (error) {
    console.error(`Trends error: ${error.message}`);
  }
};

const renderTrendChart = (items) => {
  if (!items.length) return;
  
  const ctx = document.getElementById('trend-chart');
  if (!ctx) return;

  const labels = items.map(item => item.period);
  const data = items.map(item => item.average_value);
  
  if (state.charts.trend) {
    state.charts.trend.destroy();
  }

  state.charts.trend = new Chart(ctx, {
    type: 'line',
    data: {
      labels: labels,
      datasets: [{
        label: 'Trend Average',
        data: data,
        borderColor: 'rgba(139, 92, 246, 1)',
        backgroundColor: 'rgba(139, 92, 246, 0.1)',
        borderWidth: 3,
        fill: true,
        tension: 0.4,
        pointRadius: 5,
        pointBackgroundColor: 'rgba(139, 92, 246, 1)',
        pointBorderColor: 'white',
        pointBorderWidth: 2,
        hoverPointRadius: 7,
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          display: true,
          labels: { font: { size: 12 }, color: '#111827' }
        }
      },
      scales: {
        y: {
          beginAtZero: false,
          ticks: { color: '#6b7280' },
          grid: { color: '#e5e7eb' }
        },
        x: {
          ticks: { color: '#6b7280' },
          grid: { color: '#e5e7eb' }
        }
      }
    }
  });
};

const pingApi = async () => {
  try {
    const response = await fetch(`${API_BASE}/health`);
    if (response.ok) {
      setApiStatus('OK', true);
    } else {
      setApiStatus('Error', false);
    }
  } catch {
    setApiStatus('Unreachable', false);
  }
};

const fetchSources = async () => {
  try {
    const response = await authFetch(`${API_BASE}/indicators/?limit=1`);
    const data = await response.json();
    
    const sources = new Map();
    data.forEach(item => {
      if (item.source && item.source.id) {
        sources.set(item.source.id, item.source);
      }
    });

    if (sources.size === 0) {
      selectors.sourcesContainer.innerHTML = '<p class="empty">No data sources available</p>';
      return;
    }

    selectors.sourcesContainer.innerHTML = Array.from(sources.values())
      .map(source => `
        <div class="source-card">
          <h3>${source.name}</h3>
          <p><strong>URL:</strong></p>
          <a href="${source.url}" target="_blank" rel="noopener noreferrer" class="source-link">
            ${source.url}
          </a>
          <p><strong>Description:</strong></p>
          <p>${source.description || 'No description available'}</p>
        </div>
      `)
      .join('');
    
    console.log(`Loaded ${sources.size} data sources.`);
  } catch (error) {
    console.error(`Sources error: ${error.message}`);
    selectors.sourcesContainer.innerHTML = '<p class="empty">Failed to load sources</p>';
  }
};

const init = () => {
  toggleAdminSections();
  selectors.registerForm.addEventListener('submit', registerUser);
  selectors.loginForm.addEventListener('submit', login);
  selectors.logoutBtn.addEventListener('click', logout);
  selectors.refreshIndicators.addEventListener('click', fetchIndicators);
  selectors.createIndicatorForm?.addEventListener('submit', createIndicator);
  selectors.fetchAveragesBtn.addEventListener('click', fetchAverages);
  selectors.fetchTrendBtn.addEventListener('click', fetchTrend);
  selectors.refreshUsersBtn?.addEventListener('click', fetchUsers);
  selectors.refreshSourcesBtn?.addEventListener('click', fetchSources);
  selectors.usersBody?.addEventListener('click', handleUserAction);

  if (state.token) {
    updateUserInfo();
    fetchIndicators();
    if (state.isAdmin) {
      fetchUsers();
    }
  }

  fetchSources();
  pingApi();
  console.log('Interface initialized.');
};

document.addEventListener('DOMContentLoaded', init);
