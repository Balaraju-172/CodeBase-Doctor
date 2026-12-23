
import { useEffect, useMemo, useRef, useState } from 'react';

import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  Bug,
  CheckCircle2,
  FileCode2,
  Plus,
  Search,
  Sparkles,
  User,
  LogOut,
  ChevronDown,
  Github,
  X,
  GitBranch,
  CalendarDays,
  ExternalLink,
  FolderGit2
} from 'lucide-react';

import { Link, useNavigate } from 'react-router-dom';

import { activities } from '../data/sampleData';

import { PageHeader, StatCard } from '../components/UI';

import { useAuth } from '../Authentication/AuthContext';
import { supabase } from '../lib/supabaseClient';

import '../styles.css';
import './Dashboard.css';

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:3001';

export default function Dashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [repositories, setRepositories] = useState([]);
  const [repositoriesLoading, setRepositoriesLoading] = useState(true);
  const [repositoryError, setRepositoryError] = useState('');

  const [query, setQuery] = useState('');
  const [stats, setStats] = useState(null);
  const [statsLoading, setStatsLoading] = useState(true);
  const [statsError, setStatsError] = useState('');

  const [selectedRepository, setSelectedRepository] = useState(null);

  const [profileOpen, setProfileOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState('');

  const profileRef = useRef(null);

  const userName =
    user?.user_metadata?.full_name ||
    user?.email?.split('@')[0] ||
    'User';

  const userEmail = user?.email || '';

  const initials = userName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map(part => part[0].toUpperCase())
    .join('');

  const currentHour = new Date().getHours();

  const greeting =
    currentHour < 12
      ? 'Good morning'
      : currentHour < 17
        ? 'Good afternoon'
        : 'Good evening';

  const today = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric'
  }).toUpperCase();

  function formatDate(date) {
    if (!date) return 'Not available';

    return new Date(date).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    });
  }

  // Fetch repositories belonging to logged-in user.
  async function fetchUserRepositories() {
    if (!user?.id) {
      setRepositories([]);
      setRepositoriesLoading(false);
      return;
    }

    try {
      setRepositoriesLoading(true);
      setRepositoryError('');

      const { data, error } = await supabase
        .from('repositories')
        .select(`
          id,
          user_id,
          owner,
          repo,
          github_url,
          default_branch,
          created_at,
          updated_at
        `)
        .eq('user_id', user.id)
        .order('updated_at', { ascending: false });

      if (error) throw error;

      setRepositories(data || []);

    } catch (error) {
      console.error('Repository fetch error:', error);
      setRepositoryError(error.message);
    } finally {
      setRepositoriesLoading(false);
    }
  }

  useEffect(() => {
    fetchUserRepositories();
  }, [user?.id]);

  // Refresh repositories when returning to dashboard.
  useEffect(() => {
    function handleFocus() {
      fetchUserRepositories();
    }

    window.addEventListener('focus', handleFocus);

    return () => {
      window.removeEventListener('focus', handleFocus);
    };
  }, [user?.id]);

  // Fetch dashboard statistics.
  useEffect(() => {
    let cancelled = false;

    async function fetchStats() {
      try {
        const response = await fetch(
          `${API_BASE_URL}/api/dashboard/stats`
        );

        if (!response.ok) {
          throw new Error('Failed to fetch dashboard statistics.');
        }

        const result = await response.json();

        if (!result.success) {
          throw new Error(result.message || 'Something went wrong.');
        }

        if (!cancelled) {
          setStats(result.data);
        }

      } catch (error) {
        if (!cancelled) {
          setStatsError(error.message);
        }
      } finally {
        if (!cancelled) {
          setStatsLoading(false);
        }
      }
    }

    fetchStats();

    return () => {
      cancelled = true;
    };
  }, []);

  // Close profile and repository popups.
  useEffect(() => {
    function handleOutsideClick(event) {
      if (
        profileRef.current &&
        !profileRef.current.contains(event.target)
      ) {
        setProfileOpen(false);
      }
    }

    function handleEscape(event) {
      if (event.key === 'Escape') {
        setProfileOpen(false);
        setSelectedRepository(null);
      }
    }

    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleEscape);

    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);

  // Logout.
  async function handleLogout() {
    try {
      setLoggingOut(true);
      setLogoutError('');

      const { error } = await supabase.auth.signOut();

      if (error) throw error;

      navigate('/login', { replace: true });

    } catch (error) {
      setLogoutError(error.message);
    } finally {
      setLoggingOut(false);
    }
  }

  // Filter repositories.
  const filteredRepositories = useMemo(() => {
    return repositories.filter(repo =>
      `${repo.owner}/${repo.repo} ${repo.default_branch || ''}`
        .toLowerCase()
        .includes(query.toLowerCase())
    );
  }, [repositories, query]);

  function exploreRepository(repository) {
    setSelectedRepository(null);

    navigate(
      `/repositories/${encodeURIComponent(repository.owner)}/${encodeURIComponent(repository.repo)}?tab=chat`
    );
  }

  return (
    <div className="page-wrap">

      <PageHeader
        eyebrow={today}
        title={
          <>
            {greeting}, {userName}
            <span className="wave"> ✳</span>
          </>
        }
        description="A clear view of your codebase health, all in one place."
        action={
          <div className="dashboard-header-actions">

            <Link className="button button-primary" to="/connect">
              <Plus size={16} />
              Connect repository
            </Link>

            <div className="profile-container" ref={profileRef}>

              <button
                type="button"
                className="profile-trigger"
                onClick={() => setProfileOpen(previous => !previous)}
                aria-label="Open profile menu"
                aria-expanded={profileOpen}
              >
                <span className="profile-avatar">
                  {initials || <User size={19} />}
                </span>

                <ChevronDown
                  size={15}
                  className={`profile-chevron ${profileOpen ? 'open' : ''}`}
                />
              </button>

              {profileOpen && (
                <div className="profile-dropdown">

                  <div className="profile-user-info">
                    <span className="profile-avatar profile-avatar-large">
                      {initials || <User size={21} />}
                    </span>

                    <div className="profile-user-details">
                      <strong>{userName}</strong>
                      <span>{userEmail}</span>
                    </div>
                  </div>

                  <div className="profile-divider" />

                  <button
                    type="button"
                    className="profile-menu-item logout-menu-item"
                    onClick={handleLogout}
                    disabled={loggingOut}
                  >
                    <LogOut size={17} />
                    <span>
                      {loggingOut ? 'Logging out...' : 'Logout'}
                    </span>
                  </button>

                  {logoutError && (
                    <p className="profile-error">{logoutError}</p>
                  )}

                </div>
              )}
            </div>
          </div>
        }
      />

      {/* Welcome section */}
      {/* <section className="welcome-strip">

        <div className="welcome-icon">
          <Sparkles size={18} />
        </div>

        <div className="welcome-copy">
          <strong>Your codebase, understood.</strong>
          <span>
            Explore repositories, ask questions, and spot issues
            before they reach production.
          </span>
        </div>

        <span className="welcome-link">
          Your AI workspace <ArrowRight size={14} />
        </span>

        <div className="welcome-orbit orbit-one" />
        <div className="welcome-orbit orbit-two" />

      </section> */}

      {/* Statistics */}
      <section className="stats-grid">

        <StatCard
          label="Total repositories"
          value={repositoriesLoading ? '...' : repositories.length}
          change="Your connected repositories"
          icon={Activity}
          tone="purple"
        />

        <StatCard
          label="Files analyzed"
          value={stats?.filesAnalyzed ?? (statsLoading ? '...' : 0)}
          change="Across analyzed projects"
          icon={FileCode2}
          tone="blue"
        />

        <StatCard
          label="Potential bugs"
          value={stats?.potentialBugs ?? (statsLoading ? '...' : 0)}
          change="Detected issues"
          icon={Bug}
          tone="orange"
        />

        <StatCard
          label="Completed analyses"
          value={stats?.completedAnalyses ?? (statsLoading ? '...' : 0)}
          change="Analysis results"
          icon={CheckCircle2}
          tone="green"
        />

      </section>

      {statsError && (
        <p className="muted-cell">
          Could not load statistics: {statsError}
        </p>
      )}

      {/* Main dashboard */}
      <section className="dashboard-lower">

        <div className="panel repository-panel">

          <div className="section-heading">

            <div>
              <h2>Recent repositories</h2>
              <p>Your connected projects at a glance</p>
            </div>

            <label className="table-search">
              <Search size={14} />

              <input
                value={query}
                onChange={event => setQuery(event.target.value)}
                placeholder="Filter repositories"
                aria-label="Filter repositories"
              />
            </label>

          </div>

          <div className="table-scroll">

            <table className="data-table">

              <thead>
                <tr>
                  <th>REPOSITORY</th>
                  <th>DEFAULT BRANCH</th>
                  <th>CONNECTED ON</th>
                  <th>STATUS</th>
                  <th />
                </tr>
              </thead>

              <tbody>

                {repositoriesLoading && (
                  <tr>
                    <td colSpan="5" className="no-results">
                      Loading your repositories...
                    </td>
                  </tr>
                )}

                {!repositoriesLoading && repositoryError && (
                  <tr>
                    <td colSpan="5" className="no-results">
                      Could not load repositories: {repositoryError}
                    </td>
                  </tr>
                )}

                {!repositoriesLoading &&
                  !repositoryError &&
                  repositories.length === 0 && (
                    <tr>
                      <td colSpan="5">
                        <div className="repository-empty-state">

                          <span className="empty-repository-icon">
                            <FolderGit2 size={25} />
                          </span>

                          <strong>No recent repositories yet</strong>

                          <p>
                            Connect your first GitHub repository
                            to start exploring your codebase.
                          </p>

                          <Link
                            to="/connect"
                            className="button button-primary"
                          >
                            <Plus size={15} />
                            Connect repository
                          </Link>

                        </div>
                      </td>
                    </tr>
                  )}

                {!repositoriesLoading &&
                  !repositoryError &&
                  repositories.length > 0 &&
                  filteredRepositories.length === 0 && (
                    <tr>
                      <td colSpan="5" className="no-results">
                        No repositories match "{query}".
                      </td>
                    </tr>
                  )}

                {!repositoriesLoading &&
                  !repositoryError &&
                  filteredRepositories.slice(0, 4).map(repository => (
                    <tr
                      key={repository.id}
                      className="repository-table-row"
                      onClick={() => setSelectedRepository(repository)}
                    >

                      <td>
                        <button
                          type="button"
                          className="table-repo"
                          onClick={event => {
                            event.stopPropagation();
                            setSelectedRepository(repository);
                          }}
                        >
                          <span className="repo-mark small">
                            {repository.repo.slice(0, 2).toUpperCase()}
                          </span>

                          <span>
                            <strong>{repository.repo}</strong>
                            <small>{repository.owner}</small>
                          </span>
                        </button>
                      </td>

                      <td>
                        <span className="language-label">
                          <GitBranch size={14} />
                          {repository.default_branch || 'main'}
                        </span>
                      </td>

                      <td className="muted-cell">
                        {formatDate(repository.created_at)}
                      </td>

                      <td>
                        <span className="repository-connected-status">
                          <i />
                          Connected
                        </span>
                      </td>

                      <td>
                        <button
                          type="button"
                          className="table-view"
                          aria-label={`View ${repository.repo}`}
                          onClick={event => {
                            event.stopPropagation();
                            setSelectedRepository(repository);
                          }}
                        >
                          <ArrowUpRight size={16} />
                        </button>
                      </td>

                    </tr>
                  ))}

              </tbody>
            </table>

          </div>

          <div className="panel-footer">
            <span>
              Showing {Math.min(filteredRepositories.length, 4)} of {repositories.length} repositories
            </span>

            <Link to="/connect">
              Connect another repository <ArrowRight size={13} />
            </Link>
          </div>

        </div>

        {/* Activity */}
        <aside className="panel activity-panel">

          <div className="section-heading">
            <div>
              <h2>Recent activity</h2>
              <p>Latest workspace updates</p>
            </div>
          </div>

          <div className="activity-list">

            {activities.map(item => (
              <div className="activity-item" key={item.title}>

                <span className={`activity-icon ${item.tone}`}>
                  {item.icon === 'check' ? (
                    <CheckCircle2 size={15} />
                  ) : item.icon === 'bug' ? (
                    <Bug size={15} />
                  ) : (
                    <Activity size={15} />
                  )}
                </span>

                <span className="activity-copy">
                  <strong>{item.title}</strong>
                  <span>{item.detail}</span>
                </span>

                <time>{item.time}</time>

              </div>
            ))}

          </div>

          <div className="insight-card">
            <span><Sparkles size={14} /></span>
            <div>
              <strong>Workspace insight</strong>
              <p>
                Connect repositories to start exploring your codebase.
              </p>
            </div>
          </div>

        </aside>

      </section>

      {/* Quick repositories */}
      {!repositoriesLoading && repositories.length > 0 && (
        <section className="quick-repos">

          <div className="quick-repos-heading">
            <div>
              <h2>Pick up where you left off</h2>
              <p>Jump back into a recent project</p>
            </div>

            <Link to="/connect">
              Connect repository <ArrowRight size={13} />
            </Link>
          </div>

          <div className="repository-cards">

            {repositories.slice(0, 3).map(repository => (
              <button
                type="button"
                key={repository.id}
                className="quick-repo-card"
                onClick={() => setSelectedRepository(repository)}
              >
                <span className="quick-repo-icon">
                  <Github size={20} />
                </span>

                <span className="quick-repo-info">
                  <strong>{repository.repo}</strong>
                  <small>{repository.owner}</small>
                </span>

                <ArrowUpRight size={16} />
              </button>
            ))}

          </div>

        </section>
      )}

      {/* Repository popup */}
      {selectedRepository && (
        <div
          className="repository-modal-overlay"
          onMouseDown={event => {
            if (event.target === event.currentTarget) {
              setSelectedRepository(null);
            }
          }}
        >

          <div
            className="repository-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="repository-modal-title"
          >

            <div className="repository-modal-header">

              <div className="repository-modal-heading">

                <span className="repository-modal-icon">
                  <Github size={23} />
                </span>

                <div>
                  <h2 id="repository-modal-title">
                    {selectedRepository.repo}
                  </h2>

                  <p>{selectedRepository.owner}</p>
                </div>

              </div>

              <button
                type="button"
                className="repository-modal-close"
                onClick={() => setSelectedRepository(null)}
                aria-label="Close popup"
              >
                <X size={19} />
              </button>

            </div>

            <div className="repository-modal-body">

              <div className="repository-detail-item">
                <span>
                  <GitBranch size={16} />
                  Default branch
                </span>

                <strong>
                  {selectedRepository.default_branch || 'main'}
                </strong>
              </div>

              <div className="repository-detail-item">
                <span>
                  <CalendarDays size={16} />
                  Connected on
                </span>

                <strong>
                  {formatDate(selectedRepository.created_at)}
                </strong>
              </div>

              <div className="repository-detail-item">
                <span>
                  <Activity size={16} />
                  Status
                </span>

                <strong className="repository-connected-status">
                  <i />
                  Connected
                </strong>
              </div>

              <div className="repository-github-link">
                <Github size={16} />
                <span>{selectedRepository.github_url}</span>
              </div>

            </div>

            <div className="repository-modal-actions">

              <a
                href={selectedRepository.github_url}
                target="_blank"
                rel="noopener noreferrer"
                className="button repository-github-button"
              >
                <ExternalLink size={15} />
                View on GitHub
              </a>

              <button
                type="button"
                className="button button-primary"
                onClick={() => exploreRepository(selectedRepository)}
              >
                Explore repository
                <ArrowRight size={15} />
              </button>

            </div>

          </div>

        </div>
      )}

    </div>
  );
}
