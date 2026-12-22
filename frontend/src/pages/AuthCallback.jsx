import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import useStore from '../store/useStore';
import client from '../api/client';
import { takeReturnPath } from '../utils/returnPath';

// The backend has already set the httpOnly session cookie; fetch the user from
// /auth/me and continue to the page they first asked for. No token ever travels in the URL.
const AuthCallback = () => {
  const navigate = useNavigate();
  const setAuth = useStore((s) => s.setAuth);

  useEffect(() => {
    let active = true; // Strict Mode runs this twice, and the return path can only be taken once
    const finish = async () => {
      try {
        const response = await client.get('/auth/me');
        if (!active) return;
        setAuth(null, response.data.user); // token is in httpOnly cookie
        navigate(takeReturnPath() || '/dashboard', { replace: true });
      } catch (error) {
        if (!active) return;
        console.error('Auth callback failed:', error);
        navigate('/login?error=auth_failed', { replace: true });
      }
    };
    finish();
    return () => { active = false; };
  }, [navigate, setAuth]);

  return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="flex flex-col items-center gap-4">
        <div className="w-12 h-12 border-4 border-primary-500 rounded-full border-t-transparent animate-spin" />
        <p className="text-surface-400 text-sm">Completing sign in...</p>
      </div>
    </div>
  );
};

export default AuthCallback;
