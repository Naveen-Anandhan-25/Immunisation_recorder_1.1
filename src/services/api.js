import axios from 'axios'

const api = axios.create({
  baseURL: '/api',
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' },
})

// Auth
export const registerParent        = (data) => api.post('/parent/register', data)
export const loginParent           = (data) => api.post('/parent/login', data)
export const logoutParent          = ()     => api.post('/parent/logout')
export const loginAdmin            = (data) => api.post('/admin/login', data)
export const logoutAdmin           = ()     => api.post('/admin/logout')
export const getAuthStatus         = ()     => api.get('/auth/status')

// Parent
export const getParentDashboard    = ()         => api.get('/parent/dashboard')
export const updatePreferences     = (data)     => api.put('/parent/preferences', data)
export const addChild              = (data)     => api.post('/child/add', data)
export const getChildVaccines      = (childId)  => api.get(`/child/${childId}/vaccines`)
export const markVaccineComplete   = (recordId) => api.post(`/vaccine/${recordId}/complete`)
export const deleteParentAccount   = ()         => api.delete('/parent/delete-account')
export const deleteChild           = (childId)  => api.delete(`/child/${childId}/remove`)
export const eraseAllData          = ()         => api.delete('/parent/erase-all-data')
export const markNotificationsRead = ()         => api.post('/parent/notifications/read')

// Admin
export const getAdminDashboard  = ()         => api.get('/admin/dashboard')
export const adminSendSMS       = (recordId) => api.post(`/admin/send_sms/${recordId}`)
export const adminMakeCall      = (recordId) => api.post(`/admin/make_call/${recordId}`)
export const adminSendEmail     = (recordId) => api.post(`/admin/send_email/${recordId}`)
export const adminDeleteVaccine = (recordId) => api.delete(`/admin/delete-vaccine/${recordId}`)

export default api
