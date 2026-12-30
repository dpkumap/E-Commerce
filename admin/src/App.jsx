/* eslint-disable react/prop-types */
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import Navbar from './Components/Navbar/Navbar';
import { useAuth } from './context/AuthContext';
import Admin from './Pages/Admin/Admin';
import Login from './Pages/Login/Login';

function RequireAdmin({ children }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return <div className="page-loading">Verifying admin session…</div>;
  }

  if (!user || user.role !== 'admin') {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return children;
}

const App = () => {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route
        path="/*"
        element={
          <RequireAdmin>
            <div>
              <Navbar />
              <Admin />
            </div>
          </RequireAdmin>
        }
      />
    </Routes>
  );
};

export default App;
