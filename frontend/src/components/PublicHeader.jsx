import React from 'react';
import { Link } from 'react-router-dom';
import logo from '../assets/mnsu-logo.png';

// Header for the signed-out pages (home and login); signed-in pages use Navigation.
function PublicHeader() {
  return (
    <header className="public-header">
      <div className="public-header-inner">
        <Link to="/" className="public-brand">
          <img src={logo} alt="" className="public-logo" />
          <span className="public-brand-text">
            <span className="public-brand-name">Nursing Simulation System</span>
            <span className="public-brand-org">Minnesota State University, Mankato</span>
          </span>
        </Link>
      </div>
    </header>
  );
}

export default PublicHeader;
