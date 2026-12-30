import navlogo from '../../assets/nav-logo.png';
import navProfile from '../../assets/nav-profile.svg';
import { useAuth } from '../../context/AuthContext';
import './Navbar.css';

const Navbar = () => {
  const { user, logout } = useAuth();

  return (
    <header className="navbar">
      <img src={navlogo} className="nav-logo" alt="CrownMode Admin" />

      <div className="nav-actions">
        {user && (
          <div className="nav-user-meta">
            <span className="nav-user-name">{user.name}</span>
            <span className="nav-user-email">{user.email}</span>
          </div>
        )}
        <img src={navProfile} alt="Admin profile" className="nav-profile" />
        <button type="button" className="btn btn-secondary" onClick={logout}>
          Logout
        </button>
      </div>
    </header>
  );
};

export default Navbar;
