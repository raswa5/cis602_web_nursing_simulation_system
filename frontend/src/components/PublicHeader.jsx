import React from 'react';
import { Link } from 'react-router-dom';
import logo from '../assets/mnsu-logo.png';

// Header for the signed-out pages (home and login); signed-in pages use Navigation.
function PublicHeader() {
  return (
    <header className="public-header">
      <Link to="/" className="public-brand">
        <img src={logo} alt="" className="public-logo" />
        Nursing Simulation System
      </Link>
    </header>
  );
}

export default PublicHeader;
