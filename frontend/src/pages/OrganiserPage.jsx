import OrganiserDashboard from '../features/organiser/OrganiserDashboard.jsx';

export default function OrganiserPage() {
  return (
    <section className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Organiser Portal</h1>
        <p className="mt-1 text-sm text-slate-600">
          Propose upcoming events and monitor Admin approval status.
        </p>
      </div>
      <OrganiserDashboard />
    </section>
  );
}
