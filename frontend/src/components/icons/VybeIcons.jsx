import React from 'react';
import PropTypes from 'prop-types';

const iconMap = {
  home: (props) => (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      <path d="M3 10.2 12 3l9 7.2V20a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
      <path d="M9 22V13h6v9" />
      <path d="M7.2 16.2c1.2-1 2.6-1 3.8 0s2.6 1 3.8 0 2.6-1 3.8 0" />
    </svg>
  ),
  search: (props) => (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      <circle cx="11" cy="11" r="6" />
      <path d="M20 20l-3.2-3.2" />
      <path d="M7.5 11.2c1.1-1 2.2-1 3.3 0s2.2 1 3.3 0 2.2-1 3.3 0" />
    </svg>
  ),
  profile: (props) => (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      <path d="M20 21a8 8 0 0 0-16 0" />
      <circle cx="12" cy="9" r="3.2" />
      <path d="M6.4 9a5.6 5.6 0 0 1 11.2 0" />
      <path d="M4.6 9a7.4 7.4 0 0 1 14.8 0" />
    </svg>
  ),
  net: (props) => (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      <circle cx="12" cy="12" r="10" />
      <path d="M2 12h20" />
      <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
    </svg>
  ),
  notifications: (props) => (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 7h18s-3 0-3-7" />
      <path d="M10 19a2 2 0 0 0 4 0" />
      <path d="M19.6 7.6c1 .9 1.5 2 1.5 3.4" />
      <path d="M21.2 6c1.6 1.4 2.4 3.1 2.4 5.2" />
    </svg>
  ),
  post: (props) => (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      <path d="M21 14a4 4 0 0 1-4 4H9l-4 3v-3a4 4 0 0 1-2-3.5V8a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4z" />
      <path d="M8 10h5" />
      <path d="M8 13h8" />
      <path d="M16.8 10.2c.8.7.8 1.9 0 2.6" />
      <path d="M18.6 9c1.6 1.4 1.6 3.6 0 5" />
    </svg>
  ),
  bookmarks: (props) => (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
    </svg>
  ),
  community: (props) => (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      <circle cx="6" cy="12" r="1.7" />
      <circle cx="12.2" cy="6.2" r="1.7" />
      <circle cx="18" cy="12.2" r="1.7" />
      <circle cx="12" cy="18" r="1.7" />
      <path d="M7.4 10.9c1.1-1.6 2.5-2.8 4.3-3.7" />
      <path d="M13.6 7.2c1.8.9 3.2 2.1 4.3 3.7" />
      <path d="M16.6 13.6c-.9 1.8-2.1 3.2-3.7 4.3" />
      <path d="M11.1 17.9c-1.8-.9-3.2-2.1-4.3-3.7" />
    </svg>
  ),
  settings: (props) => (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      <path d="M12 15.2a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4z" />
      <path d="M19.3 12a7.3 7.3 0 0 0-.1-1l2-1.5-2-3.5-2.4.8a7.6 7.6 0 0 0-1.7-1L15 3H9l-.1 2.8a7.6 7.6 0 0 0-1.7 1L4.8 6 2.8 9.5l2 1.5a7.3 7.3 0 0 0 0 2l-2 1.5 2 3.5 2.4-.8a7.6 7.6 0 0 0 1.7 1L9 21h6l.1-2.8a7.6 7.6 0 0 0 1.7-1l2.4.8 2-3.5-2-1.5c.1-.3.1-.7.1-1z" />
    </svg>
  ),
  topics: (props) => (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      <circle cx="12" cy="12" r="10" />
      <circle cx="12" cy="12" r="6" />
      <circle cx="12" cy="12" r="2" />
    </svg>
  ),
  logout: (props) => (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <polyline points="16 17 21 12 16 7" />
      <line x1="21" x2="9" y1="12" y2="12" />
    </svg>
  ),
};

export const VybeIcon = ({ name, size = 24, color = 'currentColor', className = '' }) => {
  const Icon = iconMap[name];
  if (!Icon) return null;
  return (
    <span
      className={`vybe-icon inline-flex items-center justify-center ${className}`}
      style={{ width: size, height: size, color }}
    >
      <Icon width="100%" height="100%" />
    </span>
  );
};

export const HomeIcon = (props) => <VybeIcon name="home" {...props} />;
export const SearchIcon = (props) => <VybeIcon name="search" {...props} />;
export const ProfileIcon = (props) => <VybeIcon name="profile" {...props} />;
export const NetIcon = (props) => <VybeIcon name="net" {...props} />;
export const NotificationsIcon = (props) => <VybeIcon name="notifications" {...props} />;
export const PostIcon = (props) => <VybeIcon name="post" {...props} />;
export const BookmarksIcon = (props) => <VybeIcon name="bookmarks" {...props} />;
export const CommunityIcon = (props) => <VybeIcon name="community" {...props} />;
export const SettingsIcon = (props) => <VybeIcon name="settings" {...props} />;
export const TopicsIcon = (props) => <VybeIcon name="topics" {...props} />;
export const LogoutIcon = (props) => <VybeIcon name="logout" {...props} />;

VybeIcon.propTypes = {
  className: PropTypes.string,
  color: PropTypes.any,
  name: PropTypes.string,
  size: PropTypes.any,
};
