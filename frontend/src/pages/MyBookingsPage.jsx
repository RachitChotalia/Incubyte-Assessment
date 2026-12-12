import MyBookingsView from '../features/bookings/MyBookingsView.jsx';

export default function MyBookingsPage() {
  return (
    <section className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">My Bookings</h1>
        <p className="mt-1 text-sm text-slate-600">
          Review your confirmed reservations, past events, and cancel upcoming bookings.
        </p>
      </div>

      <MyBookingsView />
    </section>
  );
}
