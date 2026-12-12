import ProtectedRoute from './ProtectedRoute.jsx';

/**
 * Guard routes accessible exclusively to ORGANISER accounts.
 */
export default function OrganiserRoute() {
  return <ProtectedRoute allowedRoles={['ORGANISER']} />;
}
