import ProtectedRoute from './ProtectedRoute.jsx';

/**
 * Guard routes accessible exclusively to approved ADMIN and MASTER_ADMIN accounts.
 */
export default function AdminRoute() {
  return (
    <ProtectedRoute
      allowedRoles={['ADMIN', 'MASTER_ADMIN']}
      unauthenticatedRedirectTo="/admin/login"
    />
  );
}
