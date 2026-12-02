import React from 'react';
import { Navigate, useLocation, useParams } from 'react-router-dom';
import { useAuth, homePathForRole } from '../contexts/AuthContext.jsx';
import PortalLayout from '../layouts/PortalLayout.jsx';
import Card from '../components/common/Card.jsx';
import { SkeletonCards } from '../components/common/Skeleton.jsx';

class PageErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }
  static getDerivedStateFromError(error) {
    return { error };
  }
  componentDidCatch(error) {
    console.error(error);
  }
  componentDidUpdate(prevProps) {
    if (prevProps.resetKey !== this.props.resetKey && this.state.error) {
      this.setState({ error: null });
    }
  }
  render() {
    if (this.state.error) {
      return (
        <Card title="Unable to Display Page">
          <p className="text-[#4d595e]">{this.state.error.message || 'An unexpected rendering error occurred.'}</p>
          <p className="mt-3">
            <a
              className="inline-flex items-center justify-center gap-2 px-4 py-[9px] rounded-[8px] border border-[#cddae1] bg-white text-[#1b2124] font-bold text-[13px] !no-underline hover:bg-[#ebf2f5]"
              href={this.props.home}
            >
              Return to Dashboard
            </a>
          </p>
        </Card>
      );
    }
    return this.props.children;
  }
}

export default function ProtectedRoute({ allowedRoles, title, children }) {
  const { isAuthenticated, roleCode, loading } = useAuth();
  const location = useLocation();
  const params = useParams();

  if (loading) {
    return (
      <div className="min-h-screen bg-[#f4f8fa] p-8 max-w-6xl mx-auto">
        <SkeletonCards count={4} />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  if (allowedRoles && allowedRoles.length > 0 && !allowedRoles.includes(roleCode)) {
    return <Navigate to={homePathForRole(roleCode)} replace />;
  }

  return (
    <PortalLayout title={title}>
      <PageErrorBoundary resetKey={`${roleCode}-${location.pathname}-${params.id || ''}`} home={homePathForRole(roleCode)}>
        {children}
      </PageErrorBoundary>
    </PortalLayout>
  );
}
