import apiClient from "./client";

export const promotionsApi = {
  // Public: Active promotions for BuyPage and Agent Dashboard notices
  getActivePublic: () => apiClient.get("/promotions/active"),

  // Admin: List all promotions
  getAll: () => apiClient.get("/promotions"),

  // Admin: Get full details, bundle prices, analytics, and rewards
  getById: (id) => apiClient.get(`/promotions/${id}`),

  // Admin: Create a new promotion
  create: (data) => apiClient.post("/promotions", data),

  // Admin: Update an existing promotion
  update: (id, data) => apiClient.put(`/promotions/${id}`, data),

  // Admin: Toggle active/paused state
  toggle: (id, isActive) =>
    apiClient.patch(
      `/promotions/${id}/toggle`,
      isActive !== undefined ? { isActive } : {},
    ),

  // Admin: Delete a promotion
  remove: (id) => apiClient.delete(`/promotions/${id}`),

  // Admin: Bulk save promo bundle prices
  bulkSetPrices: (id, prices) =>
    apiClient.put(`/promotions/${id}/prices`, { prices }),

  // Admin: Get live qualifiers for a reward campaign
  getQualifiers: (id) => apiClient.get(`/promotions/${id}/qualifiers`),

  // Admin: Draw raffle winners or generate milestone/leaderboard winners
  drawWinners: (id, payload = {}) =>
    apiClient.post(`/promotions/${id}/draw`, payload),

  // Admin: Fulfill a winner reward via Hubnet, wallet credit, or manual mark
  fulfillReward: (id, rewardId, payload = {}) =>
    apiClient.post(`/promotions/${id}/rewards/${rewardId}/fulfill`, payload),

  // Admin: Send or resend winner SMS + Web Push notification
  notifyWinner: (id, rewardId) =>
    apiClient.post(`/promotions/${id}/rewards/${rewardId}/notify`),

  // Admin: Cancel a pending/failed reward
  cancelReward: (id, rewardId) =>
    apiClient.patch(`/promotions/${id}/rewards/${rewardId}/cancel`),

  // Admin: Get count of customers currently eligible for promotion launch SMS
  getSmsEligibleCount: () => apiClient.get("/promotions/sms-eligible-count"),

  // Admin: Manually trigger launch SMS for an active customer promotion
  sendLaunchSms: (id) => apiClient.post(`/promotions/${id}/send-launch-sms`),
};
