
import { useRef, useState, useEffect } from 'react';
import ReactMarkdown from 'react-markdown';
import {
    ArrowDown,
    ArrowRight,
    ArrowUp,
    Check,
    Code2,
    Copy,
    FileCode2,
    MessageSquareText,
    MoreHorizontal,
    Plus,
    Sparkles,
    ThumbsDown,
    ThumbsUp,
    UserRound
} from 'lucide-react';

import { PageHeader } from '../components/UI';

import { sendChatMessage } from '../services/chatService';

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:3001";

const suggestedQuestions = [
    'Explain the login flow',
    'Where is the database connected?',
    'Explain the API architecture',
    'Find related files for authentication',
];

export default function Chat() {

    const [messages, setMessages] = useState([]);
    const [draft, setDraft] = useState('');
    const [sending, setSending] = useState(false);
    const [error, setError] = useState('');

    // Ingestion status
    const [indexing, setIndexing] = useState(false);
    const [indexingStatus, setIndexingStatus] = useState('');

    const inputRef = useRef(null);

    // TODO: Replace these values with the connected repository.
    const owner = 'Balaraju-172';
    const repo = 'URL-SHORTENER';

    // Prevent duplicate ingestion calls during this component lifecycle.
    const ingestionStarted = useRef(false);

    // -----------------------------------------
    // WORKFLOW A: REPOSITORY INGESTION
    // -----------------------------------------

    useEffect(() => {

        async function indexRepository() {

            // Already triggered in this component lifecycle.
            if (ingestionStarted.current) return;

            ingestionStarted.current = true;

            try {

                setIndexing(true);
                setIndexingStatus('Checking repository indexing status...');

                // Call existing Analyze API.
                // Backend should check whether repository is already indexed.
                const response = await fetch(
                    `${API_URL}/api/repositories/${owner}/${repo}/analyze`,
                    {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json'
                        }
                    }
                );

                const result = await response.json();

                if (!response.ok) {
                    throw new Error(
                        result.message ||
                        result.detail ||
                        'Repository ingestion failed'
                    );
                }

                setIndexingStatus(
                    result.alreadyIndexed
                        ? 'Repository already indexed in ChromaDB.'
                        : 'Repository successfully indexed in ChromaDB.'
                );

            } catch (err) {

                console.error('Repository ingestion error:', err);

                setIndexingStatus('');
                setError(
                    `Repository indexing failed: ${err.message}`
                );

                // Allow retry if ingestion failed.
                ingestionStarted.current = false;

            } finally {

                setIndexing(false);
                console.log('Repository********************* ingestion process completed.')
            }
        }


        indexRepository();

    }, []);

    // -----------------------------------------
    // WORKFLOW B: RAG CHAT
    // -----------------------------------------

    async function sendMessage(text = draft) {

        const trimmed = text.trim();

        if (!trimmed || sending) return;

        // Don't search before repository ingestion completes.
        if (indexing || !indexingStatus) {
            setError('Please wait until repository indexing is completed.');
            return;
        }

        const userMessage = {
            role: 'user',
            text: trimmed
        };

        setMessages(current => [
            ...current,
            userMessage
        ]);

        setDraft('');
        setSending(true);
        setError('');

        try {

            // This API should:
            // 1. Search ChromaDB using the question.
            // 2. Retrieve relevant code chunks.
            // 3. Send those chunks to the LLM.
            // 4. Return the generated answer and source files.

            const result = await sendChatMessage({
                owner,
                repo,
                question: trimmed
            });

            // const assistantMessage = {
            //     role: 'assistant',
            //     text: result.answer,
            //     files: result.sources || []
            // };

            // setMessages(current => [
            //     ...current,
            //     assistantMessage
            // ]);

           // Debug complete backend response
            console.log("========== BACKEND RESPONSE ==========");
            console.log("Result:", result);
            console.log("JSON:", JSON.stringify(result, null, 2));
            console.log("Keys:", Object.keys(result || {}));
                    
            // Temporarily support common response structures
            const answer =
                result?.answer ||
                result?.data?.answer ||
                result?.response ||
                result?.aiResponse ||
                result?.data?.response;
                    
            console.log("EXTRACTED ANSWER:", answer);
                    
            if (typeof answer !== 'string' || !answer.trim()) {
                throw new Error(
                    "AI answer not found. Check the complete backend response in console."
                );
            }
            
            const assistantMessage = {
                role: 'assistant',
                text: answer,
                files: result?.sources || result?.data?.sources || []
            };
            
            setMessages(current => [
                ...current,
                assistantMessage
            ]);
            
            console.log("AI RESPONSE GENERATED:", answer);

        } catch (err) {

            console.error('Chat error:', err);

            setError(err.message || 'Something went wrong');

        } finally {

            setSending(false);

        }
    }

    // -----------------------------------------
    // NEW CONVERSATION
    // -----------------------------------------

    function newConversation() {

        setMessages([]);
        setDraft('');
        setError('');

    }

    // -----------------------------------------
    // COPY RESPONSE
    // -----------------------------------------

    async function copyResponse(text) {

        try {

            await navigator.clipboard.writeText(text);

        } catch (err) {

            console.error('Copy failed:', err);

        }
    }

    return (

        <div className="page-wrap chat-page">

            <PageHeader
                eyebrow="YOUR CODEBASE, IN CONTEXT"
                title="AI code chat"
                description="Ask questions about your repositories and get oriented faster."
                action={
                    <button
                        className="button button-secondary"
                        onClick={newConversation}
                    >
                        <Plus size={15} />
                        New conversation
                    </button>
                }
            />

            <div className="chat-layout">

                <section className="panel chat-main">

                    {/* Repository information */}

                    <div className="chat-context-bar">

                        <span className="repo-mark tiny">
                            {repo.slice(0, 2).toUpperCase()}
                        </span>

                        <span>
                            Chatting with <strong>{repo}</strong>
                        </span>

                        <span className="context-divider" />

                        <span className="context-demo">
                            <span />
                            RAG context
                        </span>

                        <button aria-label="Conversation options">
                            <MoreHorizontal size={17} />
                        </button>

                    </div>

                    {/* Ingestion status */}

                    {indexing && (
                        <div className="context-note">
                            <span className="typing-dots">...</span>
                            {indexingStatus}
                        </div>
                    )}

                    {!indexing && indexingStatus && (
                        <div className="context-note">
                            <Check size={14} />
                            {indexingStatus}
                        </div>
                    )}

                    {/* Conversation */}

                    <div className="conversation">

                        {messages.length === 0 ? (

                            <div className="conversation-empty">

                                <span className="chat-empty-icon">
                                    <MessageSquareText size={22} />
                                </span>

                                <h2>Start a new conversation</h2>

                                <p>
                                    Ask a question to explore your connected repository.
                                </p>

                            </div>

                        ) : (

                            messages.map((message, index) => (

                                <div
                                    className={`message-row ${message.role}`}
                                    key={index}
                                >

                                    <span className={`message-avatar ${message.role}`}>

                                        {message.role === 'assistant'
                                            ? <Sparkles size={15} />
                                            : <UserRound size={15} />
                                        }

                                    </span>

                                    <div className="message-body">

                                        <div className="message-author">

                                            {message.role === 'assistant'
                                                ? 'Code Doctor'
                                                : 'You'
                                            }

                                            <time>just now</time>

                                        </div>

                                        <div className="message-bubble">

                                                {message.role === 'assistant' ? (
                                                    <div className="markdown-response">
                                                        <ReactMarkdown>
                                                            {message.text || ''}
                                                        </ReactMarkdown>
                                                    </div>
                                                ) : (
                                                    <p>{message.text}</p>
                                                )}

                                                {message.files?.length > 0 && (

                                            // {message.files?.length > 0 && (

                                                <div className="source-chips">

                                                    {message.files.map((file, i) => {

                                                        const path =
                                                            typeof file === 'string'
                                                                ? file
                                                                : file.path;

                                                        return (

                                                            <button key={i}>

                                                                <FileCode2 size={12} />

                                                                {path}

                                                            </button>

                                                        );

                                                    })}

                                                </div>

                                            )}

                                        </div>

                                        {message.role === 'assistant' && (

                                            <div className="message-actions">

                                                <button
                                                    title="Copy response"
                                                    onClick={() => copyResponse(message.text)}
                                                >
                                                    <Copy size={13} />
                                                </button>

                                                <button title="Helpful">
                                                    <ThumbsUp size={13} />
                                                </button>

                                                <button title="Not helpful">
                                                    <ThumbsDown size={13} />
                                                </button>

                                            </div>

                                        )}

                                    </div>

                                </div>

                            ))

                        )}

                        {/* Loading indicator */}

                        {sending && (

                            <div className="typing-indicator">

                                <span className="message-avatar assistant">
                                    <Sparkles size={15} />
                                </span>

                                <span>
                                    Searching repository context
                                    <span className="typing-dots">...</span>
                                </span>

                            </div>

                        )}

                        {/* Error message */}

                        {error && (

                            <div className="chat-error">
                                {error}
                            </div>

                        )}

                    </div>

                    {/* Input area */}

                    <div className="chat-composer">

                        <textarea
                            ref={inputRef}
                            value={draft}

                            onChange={(event) =>
                                setDraft(event.target.value)
                            }

                            onKeyDown={(event) => {

                                if (
                                    event.key === 'Enter' &&
                                    !event.shiftKey
                                ) {

                                    event.preventDefault();

                                    sendMessage();

                                }

                            }}

                            placeholder={
                                indexing
                                    ? "Indexing repository..."
                                    : "Ask a question about this codebase..."
                            }
                            rows={2}
                            aria-label="Your message"
                            disabled={indexing}
                        />

                        <div className="composer-bottom">

                            <span>
                                <Code2 size={13} />
                                Answers use repository context
                            </span>

                            <button
                                className="send-button"
                                onClick={() => sendMessage()}
                                disabled={
                                    !draft.trim() ||
                                    sending ||
                                    indexing ||
                                    !indexingStatus
                                }
                                aria-label="Send message"
                            >

                                <ArrowUp size={16} />

                            </button>

                        </div>

                    </div>

                    <div className="chat-disclaimer">

                        AI responses are generated using your repository's code context.

                    </div>

                </section>

                {/* Right sidebar */}

                <aside className="chat-sidebar">

                    {/* Suggested questions */}

                    <div className="panel suggestions-panel">

                        <div className="suggestion-title">

                            <Sparkles size={15} />

                            <h3>Try asking</h3>

                        </div>

                        <p>
                            Start with a question or choose a suggestion.
                        </p>

                        {suggestedQuestions.map(question => (

                            <button
                                className="suggestion-button"
                                key={question}
                                onClick={() => sendMessage(question)}
                                disabled={indexing || !indexingStatus || sending}
                            >

                                {question}

                                <ArrowRight size={14} />

                            </button>

                        ))}

                    </div>

                    {/* Repository context */}

                    <div className="panel context-panel">

                        <div className="context-heading">
                            <h3>Context</h3>
                        </div>

                        <div className="context-repo">

                            <span className="repo-mark tiny">
                                {repo.slice(0, 2).toUpperCase()}
                            </span>

                            <span>

                                <strong>{repo}</strong>

                                <small>{owner} / main</small>

                            </span>

                        </div>

                        <div className="context-stat">

                            <span>Repository</span>

                            <strong>{repo}</strong>

                        </div>

                        <div className="context-stat">

                            <span>Context source</span>

                            <strong>ChromaDB</strong>

                        </div>

                        <div className="context-note">

                            <FileCode2 size={14} />

                            <span>
                                Answers are based on retrieved repository chunks.
                            </span>

                        </div>

                    </div>

                </aside>

            </div>

        </div>

    );

}
