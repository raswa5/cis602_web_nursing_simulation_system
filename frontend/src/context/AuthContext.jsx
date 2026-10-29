// Auth state from the SuperTokens session plus the local user profile.

import React, {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState
} from 'react';
import EmailPassword from 'supertokens-auth-react/recipe/emailpassword';
import Session from 'supertokens-auth-react/recipe/session';
import { getUserProfile } from '../services/api';

const AuthContext = createContext();

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
};

export const AuthProvider = ({ children }) => {
  const session = Session.useSessionContext();
  const [userProfile, setUserProfile] = useState(null);
  const [profileLoading, setProfileLoading] = useState(true);

  useEffect(() => {
    if (session.loading) {
      return undefined;
    }

    let cancelled = false;

    if (!session.doesSessionExist) {
      setUserProfile(null);
      setProfileLoading(false);
      return () => {
        cancelled = true;
      };
    }

    setProfileLoading(true);
    Session.getAccessToken()
      .then((accessToken) => {
        if (!accessToken) {
          throw new Error('No active SuperTokens session');
        }
        return getUserProfile(accessToken);
      })
      .then((profile) => {
        if (!cancelled) {
          setUserProfile(profile);
        }
      })
      .catch((error) => {
        console.error('Error fetching user profile:', error);
        if (!cancelled) {
          setUserProfile(null);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setProfileLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [session.loading, session.doesSessionExist, session.userId]);

  const signup = async (email, password, name, role) => {
    const result = await EmailPassword.signUp({
      formFields: [
        { id: 'email', value: email },
        { id: 'password', value: password },
        { id: 'name', value: name },
        { id: 'role', value: role },
        { id: 'department', value: 'Nursing' }
      ]
    });

    if (result.status === 'FIELD_ERROR') {
      throw new Error(result.formFields.map((field) => field.error).join(', '));
    }
    if (result.status === 'SIGN_UP_NOT_ALLOWED') {
      throw new Error(result.reason);
    }

    return { success: true, needsApproval: true };
  };

  const login = async (email, password) => {
    const result = await EmailPassword.signIn({
      formFields: [
        { id: 'email', value: email },
        { id: 'password', value: password }
      ]
    });

    if (result.status === 'WRONG_CREDENTIALS_ERROR') {
      throw new Error('Incorrect email or password');
    }
    if (result.status === 'FIELD_ERROR') {
      throw new Error(result.formFields.map((field) => field.error).join(', '));
    }
    if (result.status === 'SIGN_IN_NOT_ALLOWED') {
      throw new Error(result.reason);
    }

    return { success: true };
  };

  const forgotPassword = async (email) => {
    const result = await EmailPassword.sendPasswordResetEmail({
      formFields: [{ id: 'email', value: email }]
    });

    if (result.status === 'FIELD_ERROR') {
      throw new Error(result.formFields.map((field) => field.error).join(', '));
    }

    return { success: true };
  };

  const logout = async () => {
    await Session.signOut();
    setUserProfile(null);
  };

  const currentUser = useMemo(() => {
    if (!session.doesSessionExist) {
      return null;
    }

    return {
      uid: session.userId,
      email: userProfile?.email,
      emailVerified: undefined,
      getIdToken: async () => {
        const accessToken = await Session.getAccessToken();
        if (!accessToken) {
          throw new Error('No active SuperTokens session');
        }
        return accessToken;
      }
    };
  }, [session.doesSessionExist, session.userId, userProfile]);

  const loading = session.loading || profileLoading;
  const markPasswordChanged = () =>
    setUserProfile((profile) => profile && { ...profile, must_change_password: false });

  const value = {
    currentUser,
    userProfile,
    loading,
    signup,
    login,
    logout,
    forgotPassword,
    markPasswordChanged,
    isAuthenticated: session.doesSessionExist,
    isStudent: userProfile?.role === 'student',
    isFaculty: userProfile?.role === 'faculty',
    isAdmin: userProfile?.role === 'admin',
    isEmailVerified: undefined
  };

  return (
    <AuthContext.Provider value={value}>
      {!loading && children}
    </AuthContext.Provider>
  );
};
