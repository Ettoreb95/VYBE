import React, { useState } from 'react';
import { BarChart2, Check, Download, Clock } from 'lucide-react';
import PropTypes from 'prop-types';

const PollDisplay = ({ poll, _postId, currentUser, onVote, onExport, isAuthor }) => {
    const [selectedOptions, setSelectedOptions] = useState([]);
    const [isSubmitting, setIsSubmitting] = useState(false);

    if (!poll || !poll.options || poll.options.length === 0) return null;

    // Check if deadline has passed
    const isExpired = poll.deadline && new Date(poll.deadline) < new Date();
    
    // Check if user has already voted
    const hasVoted = poll.options.some(option => 
        option.votes && option.votes.some(vote => 
            (typeof vote.user === 'string' ? vote.user : vote.user?._id) === currentUser?._id
        )
    );

    // Calculate total votes
    const totalVotes = poll.options.reduce((acc, option) => acc + (option.votes?.length || 0), 0);

    const handleOptionSelect = (optionId) => {
        if (hasVoted || isExpired) return;

        if (poll.type === 'multiple') {
            if (selectedOptions.includes(optionId)) {
                setSelectedOptions(selectedOptions.filter(id => id !== optionId));
            } else {
                setSelectedOptions([...selectedOptions, optionId]);
            }
        } else {
            // Single choice (text or scale)
            setSelectedOptions([optionId]);
        }
    };

    const handleSubmitVote = async () => {
        if (selectedOptions.length === 0 || isSubmitting) return;

        setIsSubmitting(true);
        try {
            // If multiple, we might need to send multiple requests or update the API to handle array
            // The current API likely handles one vote at a time or we need to loop
            // Based on previous implementation, let's assume one vote for now or loop if multiple
            // But wait, the API I wrote earlier: `const { optionId } = req.body;`
            // It only accepts one optionId. 
            // If type is multiple, the user should be able to vote for multiple options.
            // I should probably loop here if I didn't update the backend to support arrays.
            // For safety, I'll just send the first one or loop.
            
            // To be safe and simple: loop through selected options
            for (const optionId of selectedOptions) {
                await onVote(optionId);
            }
            setSelectedOptions([]);
        } catch (error) {
            console.error("Error submitting vote:", error);
        } finally {
            setIsSubmitting(false);
        }
    };

    const renderResults = () => {
        return (
            <div className="space-y-3">
                {poll.options.map(option => {
                    const votes = option.votes?.length || 0;
                    const percentage = totalVotes > 0 ? Math.round((votes / totalVotes) * 100) : 0;
                    const isUserChoice = option.votes?.some(vote => 
                        (typeof vote.user === 'string' ? vote.user : vote.user?._id) === currentUser?._id
                    );

                    return (
                        <div key={option._id} className="relative">
                            <div className="flex justify-between text-sm mb-1">
                                <span className={`font-medium ${isUserChoice ? 'text-[var(--accent)]' : 'text-[var(--text-primary)]'}`}>
                                    {option.text} {isUserChoice && '(Tu)'}
                                </span>
                                <span className="text-[var(--text-secondary)]">
                                    {percentage}% ({votes})
                                </span>
                            </div>
                            <div className="h-2 w-full bg-[var(--bg-hover)] rounded-full overflow-hidden">
                                <div 
                                    className={`h-full rounded-full transition-all duration-500 ${isUserChoice ? 'bg-[var(--accent)]' : 'bg-[var(--text-secondary)]'}`}
                                    style={{ width: `${percentage}%` }}
                                ></div>
                            </div>
                        </div>
                    );
                })}
                <div className="flex justify-between items-center mt-4 text-xs text-[var(--text-muted)]">
                    <span>{totalVotes} voti totali</span>
                    {isExpired && <span className="flex items-center gap-1 text-[var(--accent)]"><Clock size={12} /> Sondaggio chiuso</span>}
                </div>
            </div>
        );
    };

    const renderVotingForm = () => {
        return (
            <div className="space-y-3">
                {poll.options.map(option => {
                    const isSelected = selectedOptions.includes(option._id);
                    return (
                        <div 
                            key={option._id}
                            onClick={() => handleOptionSelect(option._id)}
                            className={`p-3 rounded-[var(--radius-md)] border cursor-pointer transition-all flex items-center justify-between ${
                                isSelected 
                                    ? 'border-[var(--accent)] bg-[var(--accent-soft)]/10' 
                                    : 'border-[var(--border-subtle)] hover:border-[var(--accent-soft)] hover:bg-[var(--bg-hover)]'
                            }`}
                        >
                            <span className="text-sm font-medium text-[var(--text-primary)]">{option.text}</span>
                            {isSelected && <Check size={16} className="text-[var(--accent)]" />}
                        </div>
                    );
                })}
                <div className="flex justify-between items-center mt-4">
                    <button
                        onClick={handleSubmitVote}
                        disabled={selectedOptions.length === 0 || isSubmitting}
                        className="px-4 py-2 bg-[var(--accent)] text-white text-sm font-medium rounded-full hover:bg-[var(--accent-hover)] disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                    >
                        {isSubmitting ? 'Invio...' : 'Vota'}
                    </button>
                    {poll.deadline && (
                        <span className="text-xs text-[var(--text-muted)] flex items-center gap-1">
                            <Clock size={12} />
                            Scade il {new Date(poll.deadline).toLocaleDateString()}
                        </span>
                    )}
                </div>
            </div>
        );
    };

    return (
        <div className="mt-3 border border-[var(--border-subtle)] rounded-[var(--radius-lg)] p-4 bg-[var(--bg-base)]">
            <div className="flex items-start justify-between mb-4">
                <h4 className="font-bold text-[var(--text-primary)] flex items-center gap-2">
                    <BarChart2 size={18} className="text-[var(--accent)]" />
                    {poll.question}
                </h4>
                {isAuthor && (
                    <button 
                        onClick={onExport}
                        className="text-[var(--text-secondary)] hover:text-[var(--accent)] transition-colors p-1"
                        title="Esporta risultati CSV"
                    >
                        <Download size={16} />
                    </button>
                )}
            </div>

            {hasVoted || isExpired ? renderResults() : renderVotingForm()}
        </div>
    );
};

export default PollDisplay;

PollDisplay.propTypes = {
  _postId: PropTypes.any,
  currentUser: PropTypes.any,
  isAuthor: PropTypes.any,
  onExport: PropTypes.func,
  onVote: PropTypes.func,
  poll: PropTypes.object,
};
