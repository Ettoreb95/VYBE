import React from 'react';
import Header from './Header';
import Footer from './Footer';
import BackToTop from './BackToTop';
import PropTypes from 'prop-types';

const SimpleLayout = ({ children }) => {
  return (
    <div className="min-h-screen bg-[var(--bg-base)] flex flex-col transition-colors duration-300">
      <Header />
      <main className="mx-auto w-full max-w-7xl flex-grow px-4 py-8 pt-[var(--header-height)] sm:px-6 lg:px-8">
        {children}
      </main>
      <Footer />
      <BackToTop />
    </div>
  );
};

export default SimpleLayout;

SimpleLayout.propTypes = {
  children: PropTypes.node,
};
