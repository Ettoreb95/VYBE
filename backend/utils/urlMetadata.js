import https from 'https';
import http from 'http';
import { URL } from 'url';

/**
 * Fetches Open Graph metadata from a URL
 * @param {string} targetUrl 
 * @returns {Promise<{title: string, description: string, image: string, url: string}>}
 */
export const fetchUrlMetadata = (targetUrl) => {
    return new Promise((resolve, reject) => {
        let parsedUrl;
        try {
            parsedUrl = new URL(targetUrl);
        } catch (_e) {
            return reject(new Error('Invalid URL'));
        }

        const protocol = parsedUrl.protocol === 'https:' ? https : http;
        
        const options = {
            headers: {
                'User-Agent': 'VYBE-Link-Preview-Bot/1.0'
            },
            timeout: 5000 // 5s timeout
        };

        const req = protocol.get(targetUrl, options, (res) => {
            if (res.statusCode >= 400) {
                res.resume();
                return reject(new Error(`Request failed with status code ${res.statusCode}`));
            }

            // Limit content size to avoid parsing huge files
            const MAX_SIZE = 1024 * 1024; // 1MB
            let rawData = '';
            let size = 0;

            res.on('data', (chunk) => {
                size += chunk.length;
                if (size > MAX_SIZE) {
                    req.destroy(); // Abort
                    // Continue with what we have so far
                } else {
                    rawData += chunk;
                }
            });

            res.on('end', () => {
                const metadata = {
                    url: targetUrl,
                    title: '',
                    description: '',
                    image: ''
                };

                // Simple regex extraction for OG tags
                const titleMatch = rawData.match(/<meta\s+(?:property|name)=["']og:title["']\s+content=["'](.*?)["']/i) || 
                                   rawData.match(/<title>(.*?)<\/title>/i);
                
                const descMatch = rawData.match(/<meta\s+(?:property|name)=["']og:description["']\s+content=["'](.*?)["']/i) ||
                                  rawData.match(/<meta\s+name=["']description["']\s+content=["'](.*?)["']/i);
                
                const imageMatch = rawData.match(/<meta\s+(?:property|name)=["']og:image["']\s+content=["'](.*?)["']/i);

                if (titleMatch) metadata.title = titleMatch[1];
                if (descMatch) metadata.description = descMatch[1];
                if (imageMatch) metadata.image = imageMatch[1];

                resolve(metadata);
            });
        });

        req.on('error', (e) => {
            reject(e);
        });
        
        req.on('timeout', () => {
            req.destroy();
            reject(new Error('Request timeout'));
        });
    });
};
