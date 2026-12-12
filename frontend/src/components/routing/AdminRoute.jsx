import ProtectedRoute from './ProtectedRoute.jsx';

/**
 * Guard routes accessible exclusively to ADMIN accounts.
 */
export default function AdminRoute() {
  return <ProtectedRoute requireAdmin />;
}
