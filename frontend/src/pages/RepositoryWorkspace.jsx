
import { useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';

import {
  MessageSquare,
  FolderTree,
  Bug,
  GitBranch
} from 'lucide-react';

import Chat from './Chat';
import RepositoryExplorer from './RepositoryExplorer';
import BugReports from './BugReports';

import '../styles.css';

const tabs = [
  {
    id: 'chat',
    label: 'Chat',
    icon: MessageSquare
  },
  {
    id: 'explorer',
    label: 'Repository Explorer',
    icon: FolderTree
  },
  {
    id: 'bugs',
    label: 'Bug Reports',
    icon: Bug
  }
];

export default function RepositoryWorkspace() {
  const { owner, repo } = useParams();

  const [searchParams, setSearchParams] = useSearchParams();

  // Get the initially selected tab from the URL.
  const initialTab = searchParams.get('tab');

  const startingTab = tabs.some(tab => tab.id === initialTab)
    ? initialTab
    : 'chat';

  // Currently active tab.
  const [activeTab, setActiveTab] = useState(startingTab);

  // Store tabs that the user has visited.
  const [visitedTabs, setVisitedTabs] = useState(
    () => new Set([startingTab])
  );

  // Change the active tab without destroying the previous component.
  function changeTab(tab) {
    setActiveTab(tab);

    setVisitedTabs(current => {
      const updated = new Set(current);
      updated.add(tab);
      return updated;
    });

    setSearchParams({ tab });
  }

  return (
    <div className="page-wrap repository-workspace-page">

      {/* Workspace Header */}
      <div className="workspace-header">
        <div>
          

          <div className="workspace-repo-info">
            <GitBranch size={15} />
            <span>{owner}/{repo}</span>
          </div>
        </div>
      </div>

      {/* Workspace Tabs */}
      <div className="workspace-tabs">
        {tabs.map(tab => {
          const Icon = tab.icon;

          return (
            <button
              key={tab.id}
              className={`workspace-tab ${
                activeTab === tab.id ? 'active' : ''
              }`}
              onClick={() => changeTab(tab.id)}
            >
              <Icon size={16} />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Workspace Content */}
      <div className="workspace-tab-content">

        {/* Chat */}
        {visitedTabs.has('chat') && (
          <div
            className="workspace-tab-panel"
            hidden={activeTab !== 'chat'}
          >
            <Chat
              key={`chat-${owner}/${repo}`}
              owner={owner}
              repo={repo}
            />
          </div>
        )}

        {/* Repository Explorer */}
        {visitedTabs.has('explorer') && (
          <div
            className="workspace-tab-panel"
            hidden={activeTab !== 'explorer'}
          >
            <RepositoryExplorer
              key={`explorer-${owner}/${repo}`}
              owner={owner}
              repo={repo}
              showChat={false}
            />
          </div>
        )}

        {/* Bug Reports */}
        {visitedTabs.has('bugs') && (
          <div
            className="workspace-tab-panel"
            hidden={activeTab !== 'bugs'}
          >
            <BugReports
              key={`bugs-${owner}/${repo}`}
              owner={owner}
              repo={repo}
            />
          </div>
        )}

      </div>
    </div>
  );
}
