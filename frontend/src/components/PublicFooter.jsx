import React from 'react';

// Footer for the signed-out pages (home and login).
function PublicFooter() {
  return (
    <footer className="public-footer">
      <div className="public-footer-inner">
        <span className="public-footer-name">Nursing Simulation System</span>
        <span>Minnesota State University, Mankato</span>
      </div>
    </footer>
  );
}

export default PublicFooter;
