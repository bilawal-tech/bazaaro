import { useSelector } from 'react-redux';
import { FiTruck } from 'react-icons/fi';
import { selectUser } from '../../redux/slices/authSlice';
import EmptyState from '../../components/common/EmptyState';

// Rider ka ghar. Orders ki list aur status buttons agle patches mein aayenge.
function RiderHome() {
  const user = useSelector(selectUser);
  const rider = user?.user;

  return (
    <div className="container-page py-8">
      <h1 className="page-title">Hello, {rider?.name}</h1>
      <p className="mt-1 text-sm text-ink-soft">
        {rider?.rider?.city ? `Your city: ${rider.rider.city}` : 'No city set. Ask the admin.'}
      </p>

      <div className="mt-8">
        <EmptyState
          icon={<FiTruck size={28} />}
          title="No deliveries yet"
          text="Orders from your city will show up here."
        />
      </div>
    </div>
  );
}

export default RiderHome;
