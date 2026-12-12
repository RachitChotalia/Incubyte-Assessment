import AdminDashboard from '../features/admin/AdminDashboard.jsx';

export default function AdminPage() {
  return (
    <section className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Admin Dashboard</h1>
        <p className="mt-1 text-sm text-slate-600">
          Create, update, soft-delete events, add seats, and review approvals.
        </p>
      </div>
      <AdminDashboard />
    </section>
  );
}
