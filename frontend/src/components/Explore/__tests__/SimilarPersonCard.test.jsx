
import React from 'react';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import SimilarPersonCard from '../SimilarPersonCard';

// Mock useNavigate
const mockNavigate = jest.fn();
jest.mock('react-router-dom', () => ({
    useNavigate: () => mockNavigate
}));

/**
 * Helper function to programmatically verify parent-child relationship
 * as requested by the user.
 * 
 * @param {string} parentTestId - data-testid of the parent element
 * @param {string} childTestId - data-testid of the child element
 * @returns {boolean} - true if valid
 * @throws {Error} - if elements missing or relationship invalid
 */
const verifyDomContainment = (parentTestId, childTestId) => {
    const parent = screen.queryByTestId(parentTestId);
    const child = screen.queryByTestId(childTestId);

    if (!parent) {
        throw new Error(`Parent element with testId "${parentTestId}" not found in the DOM.`);
    }

    if (!child) {
        throw new Error(`Child element with testId "${childTestId}" not found in the DOM.`);
    }

    // Check if parent contains child (direct or indirect descendant)
    if (!parent.contains(child)) {
        throw new Error(`Element "${childTestId}" is NOT a descendant of "${parentTestId}".`);
    }

    return true;
};

describe('SimilarPersonCard DOM Structure Verification', () => {
    const mockPerson = {
        id: 'user456',
        name: 'Similar User',
        handle: '@similaruser',
        avatar: 'https://example.com/avatar2.jpg',
        bio: 'Similar bio',
        affinity: {
            commonThreads: 3,
            sharedInterests: ['tech', 'design']
        }
    };

    beforeEach(() => {
        jest.clearAllMocks();
    });

    test('verifies that the Follow button is correctly contained within the Similar Person Card div', () => {
        render(<SimilarPersonCard person={mockPerson} />);

        // Verify relationship using the helper function
        expect(() => {
            verifyDomContainment(`similar-person-card-${mockPerson.id}`, `similar-follow-button-${mockPerson.id}`);
        }).not.toThrow();

        // Manual assertion for clarity
        const card = screen.getByTestId(`similar-person-card-${mockPerson.id}`);
        const button = screen.getByTestId(`similar-follow-button-${mockPerson.id}`);
        expect(card).toContainElement(button);
    });

    test('throws explicit error when parent element is missing', () => {
        render(<SimilarPersonCard person={mockPerson} />);

        expect(() => {
            verifyDomContainment('non-existent-parent', `similar-follow-button-${mockPerson.id}`);
        }).toThrow('Parent element with testId "non-existent-parent" not found in the DOM.');
    });

    test('throws explicit error when child element is missing', () => {
        render(<SimilarPersonCard person={mockPerson} />);

        expect(() => {
            verifyDomContainment(`similar-person-card-${mockPerson.id}`, 'non-existent-child');
        }).toThrow('Child element with testId "non-existent-child" not found in the DOM.');
    });

    test('applies responsive sizing classes (min-h-[280px], h-auto) to prevent overflow', () => {
        render(<SimilarPersonCard person={mockPerson} />);
        const card = screen.getByTestId(`similar-person-card-${mockPerson.id}`);
        
        expect(card).toHaveClass('min-h-[280px]');
        expect(card).toHaveClass('h-auto');
        expect(card).not.toHaveClass('h-[280px]'); // Fixed height should be removed
    });

    test('maintains button visibility and containment with long bio content', () => {
        const longBioPerson = {
            ...mockPerson,
            bio: 'This is a very long bio that should cause the card to expand if the height was fixed. '.repeat(20)
        };
        
        render(<SimilarPersonCard person={longBioPerson} />);
        
        const card = screen.getByTestId(`similar-person-card-${longBioPerson.id}`);
        const button = screen.getByTestId(`similar-follow-button-${longBioPerson.id}`);
        
        // Verify button is still contained in the card
        expect(card).toContainElement(button);
        
        // Verify sizing classes are still present
        expect(card).toHaveClass('h-auto');
    });
});
