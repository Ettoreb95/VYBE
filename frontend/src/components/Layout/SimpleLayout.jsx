import React from 'react';
import Header from './Header';
import Footer from './Footer';
import BackToTop from './BackToTop';
import PropTypes from 'prop-types';

const SimpleLayout = ({ children }) => {
    return (
        <div className="min-h-screen bg-[var(--bg-base)] flex flex-col transition-colors duration-300">
            <Header />
            <main className="flex-grow pt-[72px] w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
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
