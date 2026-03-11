import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import PostItem from '../Feed/PostItem';
import { useLanguage } from '../../contexts/LanguageContext';
import PropTypes from 'prop-types';

const ThreadHeader = ({ post }) => {
    const { t } = useLanguage();
    if (!post) return null;

    return (
        <div className="mb-4">
            <div className="flex items-center gap-2 mb-4 text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors">
                <Link to="/" className="p-2 -ml-2 rounded-full hover:bg-[var(--bg-hover)]">
                    <ArrowLeft size={20} />
                </Link>
                <span className="font-medium">{t('common.thread')}</span>
            </div>
            
            <PostItem post={post} isThreadView={true} />
        </div>
    );
};

export default ThreadHeader;

ThreadHeader.propTypes = {
  post: PropTypes.object,
};
