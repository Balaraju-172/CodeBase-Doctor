import { useRef, useState, useEffect } from 'react';
import ReactMarkdown from 'react-markdown';

import {
  ArrowRight,
  ArrowUp,
  Check,
  Code2,
  Copy,
  FileCode2,
  MessageSquareText,
  Plus,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  UserRound
} from 'lucide-react';

import { useParams } from 'react-router-dom';
import { sendChatMessage } from '../services/chatService';

const API_URL =
  import.meta.env.VITE_API_URL || 'http://localhost:3001';

const suggestedQuestions = [
  'Explain the login flow',
  'Where is the database connected?',
  'Explain the API architecture',
  'Find related files for authentication'
];

export default function Chat({ owner: ownerProp, repo: repoProp }) {
  const params = useParams();

  const owner = ownerProp || params.owner;
  const repo = repoProp || params.repo;

  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  const [indexing, setIndexing] = useState(false);
  const [indexingStatus, setIndexingStatus] = useState('');

  const inputRef = useRef(null);
  const ingestionRequest = useRef({
                              key: null,
                              promise: null
      });

  useEffect(() => {
  if (!owner || !repo) return;

  const repositoryKey = `${owner}/${repo}`;

  // Reset the request if the user opens a different repository
  if (ingestionRequest.current.key !== repositoryKey) {
    ingestionRequest.current = {
      key: repositoryKey,
      promise: null
    };
  }

  let active = true;

  setIndexing(true);
  setError('');
  setIndexingStatus('Checking repository indexing status...');

  // Start the API request only if one doesn't already exist
  if (!ingestionRequest.current.promise) {
    ingestionRequest.current.promise = (async () => {
      const response = await fetch(
        `${API_URL}/api/repositories/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/analyze`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          }
        }
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || result.detail || 'Repository analysis failed'
        );
      }

      // Check whether RAG ingestion actually succeeded
      if (!result.data?.rag?.success) {
        throw new Error('Repository RAG ingestion failed.');
      }

      return result;
    })();
  }

  // Both StrictMode executions can observe the same Promise
  const request = ingestionRequest.current.promise;

  request
    .then((result) => {
      if (!active) return;

      console.log('Repository indexing result:', result);

      setIndexingStatus(
        'Repository successfully indexed. You can start chatting!'
      );
    })
    .catch((err) => {
      if (!active) return;

      console.error('Repository indexing error:', err);

      setIndexingStatus('');
      setError(`Repository indexing failed: ${err.message}`);

      // Allow retry after failure
      ingestionRequest.current.promise = null;
    })
    .finally(() => {
      if (active) {
        setIndexing(false);
      }
    });

  return () => {
    active = false;
  };

}, [owner, repo]);

  async function sendMessage(text = draft) {
    const trimmed = text.trim();

    if (!trimmed || sending) return;

    if (indexing || !indexingStatus) {
      setError('Please wait until repository indexing is completed.');
      return;
    }

    setMessages(current => [
      ...current,
      { role: 'user', text: trimmed }
    ]);

    setDraft('');
    setSending(true);
    setError('');

    try {
      const result = await sendChatMessage({
        owner,
        repo,
        question: trimmed
      });

      const answer =
        result?.answer ||
        result?.data?.answer ||
        result?.response ||
        result?.aiResponse ||
        result?.data?.response;

      if (typeof answer !== 'string' || !answer.trim()) {
        throw new Error('AI answer not found in backend response.');
      }

      setMessages(current => [
        ...current,
        {
          role: 'assistant',
          text: answer,
          files: result?.sources || result?.data?.sources || []
        }
      ]);

    } catch (err) {
      console.error('Chat error:', err);
      setError(err.message || 'Something went wrong.');
    } finally {
      setSending(false);
    }
  }

  function newConversation() {
    setMessages([]);
    setDraft('');
    setError('');
  }

  async function copyResponse(text) {
    try {
      await navigator.clipboard.writeText(text);
    } catch (err) {
      console.error('Copy failed:', err);
    }
  }

  if (!owner || !repo) {
    return <div className="panel">No repository selected.</div>;
  }

  return (
    <div className="chat-layout">

      <section className="panel chat-main">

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

          <button onClick={newConversation} title="New conversation">
            <Plus size={16} />
          </button>
        </div>

        {(indexing || indexingStatus) && (
          <div className="context-note">
            {indexing
              ? <span className="typing-dots">...</span>
              : <Check size={14} />}
            {indexingStatus}
          </div>
        )}

        <div className="conversation">

          {messages.length === 0 ? (
            <div className="conversation-empty">

              <span className="chat-empty-icon">
                <MessageSquareText size={22} />
              </span>

              <h2>Start a new conversation</h2>

              <p>
                Ask questions about {owner}/{repo}.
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
                    : <UserRound size={15} />}
                </span>

                <div className="message-body">

                  <div className="message-author">
                    {message.role === 'assistant' ? 'Code Doctor' : 'You'}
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
                      <div className="source-chips">
                        {message.files.map((file, i) => {
                          const path = typeof file === 'string'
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

          {sending && (
            <div className="typing-indicator">
              <span className="message-avatar assistant">
                <Sparkles size={15} />
              </span>
              Searching repository context...
            </div>
          )}

          {error && <div className="chat-error">{error}</div>}

        </div>

        <div className="chat-composer">

          <textarea
            ref={inputRef}
            value={draft}
            onChange={event => setDraft(event.target.value)}
            onKeyDown={event => {
              if (event.key === 'Enter' && !event.shiftKey) {
                event.preventDefault();
                sendMessage();
              }
            }}
            placeholder={
              indexing
                ? 'Indexing repository...'
                : 'Ask a question about this codebase...'
            }
            rows={2}
            disabled={indexing || !indexingStatus}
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

      <aside className="chat-sidebar">

        <div className="panel suggestions-panel">

          <div className="suggestion-title">
            <Sparkles size={15} />
            <h3>Try asking</h3>
          </div>

          <p>Start with a question or choose a suggestion.</p>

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
            <span>Answers use retrieved repository chunks.</span>
          </div>

        </div>

      </aside>

    </div>
  );
}
