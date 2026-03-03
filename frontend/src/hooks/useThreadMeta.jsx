import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

export const useThreadMeta = (post) => {
    const location = useLocation();

    useEffect(() => {
        if (!post || location.pathname.startsWith('/preview')) return;

        const title = `${post.author.username}: ${post.content.slice(0, 60)}...`;
        const description = post.content.slice(0, 160);
        const ogImage = post.image || 
                        post.author.profileImage || 
                        `https://api.dicebear.com/7.x/avataaars/svg?seed=${post.author.username}`;

        // Set Document Title
        document.title = `VYBE - ${title}`;

        // Helper to set meta tags dynamically
        const setMetaTag = (attr, key, content) => {
            let element = document.querySelector(`meta[${attr}="${key}"]`);
            if (!element) {
                element = document.createElement('meta');
                element.setAttribute(attr, key);
                document.head.appendChild(element);
            }
            element.setAttribute('content', content);
        };

        // OG Tags
        setMetaTag('property', 'og:title', title);
        setMetaTag('property', 'og:description', description);
        setMetaTag('property', 'og:image', ogImage);
        setMetaTag('property', 'og:image:width', '1200');
        setMetaTag('property', 'og:image:height', '630');
        setMetaTag('property', 'og:url', window.location.href);
        setMetaTag('property', 'og:type', 'article');
        setMetaTag('property', 'og:site_name', 'VYBE');

        // Twitter Tags
        setMetaTag('name', 'twitter:card', 'summary_large_image');
        setMetaTag('name', 'twitter:title', title);
        setMetaTag('name', 'twitter:description', description);
        setMetaTag('name', 'twitter:image', ogImage);

    }, [post, location.pathname]);
};
