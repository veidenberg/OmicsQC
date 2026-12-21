import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { getHomeRoute } from '../services/roleRedirect';

function PublicLanding() {
  const { user } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    document.title = "Welcome to CVDLINK";
  }, []);

  return (
    <div className="landing-page-fullscreen">
      <div className="text-center">
        <h1 className="display-1 text-dark">Welcome to CVDLINK</h1>
        <button className="btn btn-projectcolored btn-lg" onClick={() => navigate(getHomeRoute(user))}>
          Get started
        </button>
      </div>
    </div>
  );
}

export default PublicLanding;