import { apiClient } from '../../lib/apiClient.js';

/**
 * Fetch Admin users and pending requests (Master Admin only).
 */
export async function fetchAdminUsers() {
  const response = await apiClient.get('/admin/admins');
  return response?.data?.admins ?? [];
}

/**
 * Approve an Admin account request (Master Admin only).
 */
export async function approveAdminUser(id) {
  const response = await apiClient.post(`/admin/admins/${id}/approve`);
  return response?.data?.user;
}

/**
 * Reject or revoke an Admin account (Master Admin only).
 */
export async function rejectAdminUser(id) {
  const response = await apiClient.post(`/admin/admins/${id}/reject`);
  return response?.data?.user;
}
