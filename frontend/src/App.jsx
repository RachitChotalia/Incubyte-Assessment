import { QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import AppLayout from './components/layout/AppLayout.jsx';
import AdminRoute from './components/routing/AdminRoute.jsx';
import GuestOnlyRoute from './components/routing/GuestOnlyRoute.jsx';
import ProtectedRoute from './components/routing/ProtectedRoute.jsx';
import { apiClient } from './lib/apiClient.js';
import { queryClient, queryKeys } from './lib/queryClient.js';
import AdminPage from './pages/AdminPage.jsx';
import EventsPage from './pages/EventsPage.jsx';
import LoginPage from './pages/LoginPage.jsx';
import MyBookingsPage from './pages/MyBookingsPage.jsx';
import NotFoundPage from './pages/NotFoundPage.jsx';
import RegisterPage from './pages/RegisterPage.jsx';

apiClient.setUnauthorizedHandler(() => {
  apiClient.clearCsrfToken();
  queryClient.setQueryData(queryKeys.auth.me, null);
  queryClient.removeQueries({ queryKey: queryKeys.bookings.me });
});

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route path="/" element={<EventsPage />} />
        <Route element={<GuestOnlyRoute />}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
        </Route>
        <Route element={<ProtectedRoute />}>
          <Route path="/my-bookings" element={<MyBookingsPage />} />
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
