import { apiRequest, getAccessToken, isApiNotificationsEnabled } from './apiClient.js'

export const canUseNotificationsApi = () => isApiNotificationsEnabled() && Boolean(getAccessToken())

export const listNotificationsApi = () => apiRequest('/notifications')

export const markNotificationReadApi = (id) => apiRequest(`/notifications/${id}/read`, { method: 'POST' })
