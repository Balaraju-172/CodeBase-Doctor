
import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../Authentication/AuthContext';

export default function ProtectedRoute() {
  const { user, loading } = useAuth();

  // Wait until Supabase checks the existing session
  if (loading) {
    return (
      <div className="auth-loading">
        <div className="auth-spinner"></div>
        <p>Checking authentication...</p>
      </div>
    );
  }

  // If user is not logged in, redirect to login
  if (!user) {
    return <Navigate to="/login" replace />;
  }

  // Logged-in users can access protected routes
  return <Outlet />;
}
