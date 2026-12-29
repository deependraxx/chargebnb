const BASE = '/api';

async function request(path, options = {}) {
  const res = await fetch(`${BASE}${path}`, {
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data;
}

export const api = {
  // Health
  health() {
    return request('/health');
  },

  // Auth
  signup(payload) {
    return request('/auth/signup', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  login(payload) {
    return request('/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  logout() {
    return request('/auth/logout', { method: 'POST' });
  },
  getMe() {
    return request('/auth/me');
  },
  updateProfile(payload) {
    return request('/auth/me', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  // Chargers
  getChargers(params = {}) {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') {
        query.set(k, String(v));
      }
    });
    const qs = query.toString();
    return request(`/chargers${qs ? `?${qs}` : ''}`);
  },
  getCharger(id) {
    return request(`/chargers/${id}`);
  },
  getNearbyStations({ lat, lng, radiusKm = 12 }) {
    const qs = new URLSearchParams({
      lat: String(lat),
      lng: String(lng),
      radiusKm: String(radiusKm),
    }).toString();
    return request(`/stations/nearby?${qs}`);
  },
  createReview(chargerId, payload) {
    return request(`/chargers/${chargerId}/reviews`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  createCharger(payload) {
    return request('/chargers', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  updateCharger(id, payload) {
    return request(`/chargers/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },
  deleteCharger(id) {
    return request(`/chargers/${id}`, {
      method: 'DELETE',
    });
  },
  uploadChargerPhoto(chargerId, payload) {
    return request(`/chargers/${chargerId}/photos`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  setCoverPhoto(chargerId, photoId) {
    return request(`/chargers/${chargerId}/photos/${photoId}/cover`, {
      method: 'PATCH',
    });
  },
  deleteChargerPhoto(chargerId, photoId) {
    return request(`/chargers/${chargerId}/photos/${photoId}`, {
      method: 'DELETE',
    });
  },

  // Bookings
  getBookings(role = 'driver') {
    return request(`/bookings?role=${encodeURIComponent(role)}`);
  },
  previewPricing(payload) {
    return request('/pricing/preview', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  createBooking(payload) {
    return request('/bookings', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  createPaymentOrder(payload) {
    return request('/payments/create-order', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  verifyPayment(payload) {
    return request('/payments/verify', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  cancelBooking(id) {
    return request(`/bookings/${id}/cancel`, {
      method: 'POST',
    });
  },
  approveBooking(id) {
    return request(`/bookings/${id}/approve`, {
      method: 'POST',
    });
  },
  completeBooking(id) {
    return request(`/bookings/${id}/complete`, {
      method: 'POST',
    });
  },

  // Host
  getHostSummary() {
    return request('/host/summary');
  },
  resetDemo() {
    return request('/reset', { method: 'POST' });
  },
};
