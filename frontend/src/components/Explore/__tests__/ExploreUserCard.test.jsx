
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';
import ExploreUserCard from '../ExploreUserCard';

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

describe('ExploreUserCard DOM Structure Verification', () => {
    const mockUser = {
        _id: 'user123',
        username: 'testuser',
        name: 'Test User',
        profileImage: 'https://example.com/avatar.jpg',
        bio: 'Test bio',
        profession: 'Developer',
        followersCount: 100
    };

    const mockOnFollow = jest.fn();
    const mockOnUnfollow = jest.fn();

    beforeEach(() => {
        jest.clearAllMocks();
    });

    test('verifies that the Follow button is correctly contained within the User Card div', () => {
        render(
            <ExploreUserCard 
                user={mockUser} 
                isFollowing={false} 
                onFollow={mockOnFollow} 
                onUnfollow={mockOnUnfollow} 
            />
        );

        // Verify relationship using the helper function
        expect(() => {
            verifyDomContainment(`user-card-${mockUser._id}`, `follow-button-${mockUser._id}`);
        }).not.toThrow();

        // Manual assertion for clarity
        const card = screen.getByTestId(`user-card-${mockUser._id}`);
        const button = screen.getByTestId(`follow-button-${mockUser._id}`);
        expect(card).toContainElement(button);
    });

    test('verifies relationship persists after dynamic DOM updates (interaction)', () => {
        const { rerender } = render(
            <ExploreUserCard 
                user={mockUser} 
                isFollowing={false} 
                onFollow={mockOnFollow} 
                onUnfollow={mockOnUnfollow} 
            />
        );

        // Initial check
        verifyDomContainment(`user-card-${mockUser._id}`, `follow-button-${mockUser._id}`);

        // Simulate interaction (Click Follow)
        const button = screen.getByTestId(`follow-button-${mockUser._id}`);
        fireEvent.click(button);
        expect(mockOnFollow).toHaveBeenCalledWith(mockUser._id);

        // Rerender with new state (Following)
        rerender(
            <ExploreUserCard 
                user={mockUser} 
                isFollowing={true} 
                onFollow={mockOnFollow} 
                onUnfollow={mockOnUnfollow} 
            />
        );

        // Verify button text changed
        expect(screen.getByText('Segui già')).toBeInTheDocument();

        // Verify relationship still holds
        expect(() => {
            verifyDomContainment(`user-card-${mockUser._id}`, `follow-button-${mockUser._id}`);
        }).not.toThrow();
    });

    test('throws explicit error when parent element is missing', () => {
        render(
            <ExploreUserCard 
                user={mockUser} 
                isFollowing={false} 
                onFollow={mockOnFollow} 
                onUnfollow={mockOnUnfollow} 
            />
        );

        expect(() => {
            verifyDomContainment('non-existent-parent', `follow-button-${mockUser._id}`);
        }).toThrow('Parent element with testId "non-existent-parent" not found in the DOM.');
    });

    test('throws explicit error when child element is missing', () => {
        render(
            <ExploreUserCard 
                user={mockUser} 
                isFollowing={false} 
                onFollow={mockOnFollow} 
                onUnfollow={mockOnUnfollow} 
            />
        );

        expect(() => {
            verifyDomContainment(`user-card-${mockUser._id}`, 'non-existent-child');
        }).toThrow('Child element with testId "non-existent-child" not found in the DOM.');
    });
});
