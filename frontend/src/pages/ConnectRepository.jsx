
import { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CircleHelp,
  Clipboard,
  Github,
  Info,
  LockKeyhole,
  ShieldCheck,
  User,
  FolderGit2
} from 'lucide-react';

import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../Authentication/AuthContext';
import { supabase } from '../lib/supabaseClient';
import { PageHeader } from '../components/UI';

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:3001';

export default function ConnectRepository() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [owner, setOwner] = useState('');
  const [repo, setRepo] = useState('');

  const [feedback, setFeedback] = useState(null);
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();

    const trimmedOwner = owner.trim();
    const trimmedRepo = repo.trim();

    // Validate GitHub username
    const ownerPattern =
      /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?$/;

    // Validate repository name
    const repoPattern =
      /^[A-Za-z0-9._-]+$/;

    if (!ownerPattern.test(trimmedOwner)) {
      setFeedback({
        type: 'error',
        text: 'Enter a valid GitHub username or organization name.'
      });
      return;
    }

    if (
      !repoPattern.test(trimmedRepo) ||
      trimmedRepo === '.' ||
      trimmedRepo === '..'
    ) {
      setFeedback({
        type: 'error',
        text: 'Enter a valid repository name.'
      });
      return;
    }

    if (!user?.id) {
      setFeedback({
        type: 'error',
        text: 'Please log in before connecting a repository.'
      });
      return;
    }

    const githubUrl =
      `https://github.com/${trimmedOwner}/${trimmedRepo}`;

    try {
      setLoading(true);
      setFeedback(null);

      // STEP 1: Validate repository using backend
      const response = await fetch(
        `${API_BASE_URL}/api/repositories/connect`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            repoUrl: githubUrl
          })
        }
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || 'Repository connection failed.'
        );
      }

      const defaultBranch =
        result.data.defaultBranch || 'main';

      // STEP 2: Check whether repository already exists
      const { data: existingRepo, error: findError } =
        await supabase
          .from('repositories')
          .select('id')
          .eq('user_id', user.id)
          .eq('owner', trimmedOwner)
          .eq('repo', trimmedRepo)
          .maybeSingle();

      if (findError) throw findError;

      // STEP 3: Prepare repository data
      const repositoryData = {
        user_id: user.id,
        owner: trimmedOwner,
        repo: trimmedRepo,
        github_url: githubUrl,
        default_branch: defaultBranch,
        updated_at: new Date().toISOString()
      };

      // STEP 4: Update existing repository or insert new one
      let saveError;

      if (existingRepo) {
        const { error } = await supabase
          .from('repositories')
          .update(repositoryData)
          .eq('id', existingRepo.id)
          .eq('user_id', user.id);

        saveError = error;
      } else {
        const { error } = await supabase
          .from('repositories')
          .insert(repositoryData);

        saveError = error;
      }

      if (saveError) throw saveError;

      // STEP 5: Navigate to repository workspace
      navigate(
        `/repositories/${encodeURIComponent(trimmedOwner)}/${encodeURIComponent(trimmedRepo)}?tab=chat`
      );

    } catch (error) {
      console.error('Repository connection error:', error);

      setFeedback({
        type: 'error',
        text: error.message
      });
    } finally {
      setLoading(false);
    }
  }

  async function copyExample() {
    try {
      await navigator.clipboard.writeText(
        'https://github.com/acme/URL-SHORTENER'
      );

      setCopied(true);

      window.setTimeout(() => {
        setCopied(false);
      }, 1800);

    } catch {
      setFeedback({
        type: 'error',
        text: 'Clipboard access is unavailable.'
      });
    }
  }

  return (
    <div className="page-wrap connect-page">

      <PageHeader
        eyebrow="GET STARTED"
        title="Connect a repository"
        description="Bring a project into your workspace to start exploring its code."
      />

      <div className="connect-layout">

        <section className="panel connect-card">

          <div className="github-heading">
            <span className="github-icon">
              <Github size={24} />
            </span>

            <div>
              <h2>Connect with GitHub</h2>
              <p>Enter your GitHub username and repository name.</p>
            </div>
          </div>

          <form onSubmit={handleSubmit} noValidate>

            {/* GitHub username */}

            <label className="field-label" htmlFor="github-owner">
              GitHub username / organization
            </label>

            <div className="url-input-wrap">
              <User size={17} />

              <input
                id="github-owner"
                type="text"
                placeholder="Enter GitHub username"
                value={owner}
                onChange={(event) => {
                  setOwner(event.target.value);
                  setFeedback(null);
                }}
                autoComplete="off"
              />
            </div>

            {/* Repository name */}

            <label
              className="field-label"
              htmlFor="repository-name"
              style={{ marginTop: '20px' }}
            >
              Repository name
            </label>

            <div className={`url-input-wrap ${
              feedback?.type === 'error' ? 'input-error' : ''
            }`}>
              <FolderGit2 size={17} />

              <input
                id="repository-name"
                type="text"
                placeholder="e.g. URL-SHORTENER"
                value={repo}
                onChange={(event) => {
                  setRepo(event.target.value);
                  setFeedback(null);
                }}
                autoComplete="off"
              />
            </div>

            <span className="field-hint">
              Enter only the repository name, not the complete URL.
            </span>

            {/* Generated GitHub URL preview */}

            {owner.trim() && repo.trim() && (
              <div className="generated-url-preview">
                <span>GENERATED GITHUB URL</span>

                <code>
                  https://github.com/{owner.trim()}/{repo.trim()}
                </code>
              </div>
            )}

            {/* Feedback */}

            {feedback && (
              <div
                className={`form-feedback ${feedback.type}`}
                role="status"
              >
                {feedback.type === 'error'
                  ? <Info size={15} />
                  : <Check size={15} />}

                {feedback.text}
              </div>
            )}

            {/* Submit */}

            <button
              type="submit"
              className="button button-primary connect-submit"
              disabled={loading || !owner.trim() || !repo.trim()}
            >
              <Github size={16} />

              {loading ? 'Connecting...' : 'Connect repository'}

              <ArrowRight size={15} />
            </button>

          </form>

          <div className="connect-divider">
            <span>WHAT HAPPENS NEXT?</span>
          </div>

          <div className="next-steps">

            <div>
              <span className="step-number">01</span>
              <p>
                <strong>Validate repository</strong>
                <span>We check your GitHub repository.</span>
              </p>
            </div>

            <div>
              <span className="step-number">02</span>
              <p>
                <strong>Save repository</strong>
                <span>Your repository is saved to your account.</span>
              </p>
            </div>

            <div>
              <span className="step-number">03</span>
              <p>
                <strong>Explore your code</strong>
                <span>Chat, explore files and review bugs.</span>
              </p>
            </div>

          </div>

          <p className="demo-note">
            <Info size={14} />
            Your repository information is associated with your account.
          </p>

        </section>

        {/* RIGHT SIDE */}

        <aside className="connect-aside">

          <div className="panel public-info">

            <span className="aside-icon">
              <ShieldCheck size={18} />
            </span>

            <h3>Public repositories</h3>

            <p>
              Connect a public GitHub repository to start
              exploring your codebase.
            </p>

            <div className="privacy-row">
              <LockKeyhole size={15} />
              <span>Your GitHub credentials are never requested.</span>
            </div>

          </div>

          <div className="panel copy-card">

            <div className="copy-card-title">
              <CircleHelp size={16} />
              <h3>How to connect?</h3>
            </div>

            <ol>
              <li>Open your repository on GitHub.</li>
              <li>Copy the username or organization name.</li>
              <li>Copy the repository name.</li>
              <li>Enter both values above.</li>
            </ol>

            <div className="copy-example">
              <code>acme / URL-SHORTENER</code>

              <button
                type="button"
                onClick={copyExample}
                aria-label="Copy example URL"
              >
                {copied
                  ? <Check size={14} />
                  : <Clipboard size={14} />}
              </button>
            </div>

            <span className="copy-hint">
              {copied
                ? 'Example URL copied'
                : 'Example repository format'}
            </span>

          </div>

          <Link className="back-dashboard" to="/dashboard">
            <ArrowLeft size={14} />
            Back to dashboard
          </Link>

        </aside>

      </div>
    </div>
  );
}
