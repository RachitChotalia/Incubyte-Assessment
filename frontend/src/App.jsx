import { QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import AppLayout from './components/layout/AppLayout.jsx';
import AdminRoute from './components/routing/AdminRoute.jsx';
import GuestOnlyRoute from './components/routing/GuestOnlyRoute.jsx';
import OrganiserRoute from './components/routing/OrganiserRoute.jsx';
import ProtectedRoute from './components/routing/ProtectedRoute.jsx';
import { apiClient } from './lib/apiClient.js';
import { queryClient, queryKeys } from './lib/queryClient.js';
import AdminLoginPage from './pages/AdminLoginPage.jsx';
import AdminPage from './pages/AdminPage.jsx';
import AdminRegisterPage from './pages/AdminRegisterPage.jsx';
import EventDetailsPage from './pages/EventDetailsPage.jsx';
import EventsPage from './pages/EventsPage.jsx';
import LoginPage from './pages/LoginPage.jsx';
import MyBookingsPage from './pages/MyBookingsPage.jsx';
import NotFoundPage from './pages/NotFoundPage.jsx';
import OrganiserPage from './pages/OrganiserPage.jsx';
import RegisterPage from './pages/RegisterPage.jsx';

apiClient.setUnauthorizedHandler(() => {
  apiClient.clearCsrfToken();
  queryClient.setQueryData(queryKeys.auth.me, null);
  queryClient.cancelQueries({ queryKey: queryKeys.bookings.me });
  queryClient.removeQueries({ queryKey: queryKeys.bookings.me });
  queryClient.cancelQueries({ queryKey: queryKeys.admin.admins });
  queryClient.removeQueries({ queryKey: queryKeys.admin.admins });
});

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route path="/" element={<EventsPage />} />
        <Route element={<GuestOnlyRoute />}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/admin/login" element={<AdminLoginPage />} />
          <Route path="/admin/register" element={<AdminRegisterPage />} />
        </Route>
        <Route element={<ProtectedRoute />}>
          <Route path="/events/:id" element={<EventDetailsPage />} />
          <Route path="/my-bookings" element={<MyBookingsPage />} />
        </Route>
        <Route element={<OrganiserRoute />}>
          <Route path="/organiser" element={<OrganiserPage />} />
        </Route>
        <Route element={<AdminRoute />}>
          <Route path="/admin" element={<AdminPage />} />
        </Route>
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </QueryClientProvider>
  );
}
