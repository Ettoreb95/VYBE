import React from 'react';
import { Link } from 'react-router-dom';

const Footer = () => {
    const currentYear = new Date().getFullYear();

    return (
        <footer className="w-full py-6 mt-auto border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] transition-colors duration-300">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row justify-between items-center gap-4 text-sm">
                <div className="text-center md:text-left font-medium">
                    &copy; {currentYear} VYBE. Tutti i diritti riservati.
                </div>
                <div className="flex flex-wrap justify-center space-x-6">
                    <Link 
                        to="/privacy" 
                        className="hover:text-[var(--accent)] transition-colors duration-200"
                        aria-label="Privacy Policy"
                    >
                        Privacy
                    </Link>
                    <Link 
                        to="/terms" 
                        className="hover:text-[var(--accent)] transition-colors duration-200"
                        aria-label="Termini di Servizio"
                    >
                        Termini
                    </Link>
                    <Link 
                        to="/contact" 
                        className="hover:text-[var(--accent)] transition-colors duration-200"
                        aria-label="Contatti"
                    >
                        Contatti
                    </Link>
                </div>
            </div>
        </footer>
    );
};

export default Footer;
