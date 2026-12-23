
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
  { id: 'chat', label: 'Chat', icon: MessageSquare },
  { id: 'explorer', label: 'Repository Explorer', icon: FolderTree },
  { id: 'bugs', label: 'Bug Reports', icon: Bug }
];

export default function RepositoryWorkspace() {
  const { owner, repo } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialTab = searchParams.get('tab');

  const [activeTab, setActiveTab] = useState(
    tabs.some(tab => tab.id === initialTab) ? initialTab : 'chat'
  );

  function changeTab(tab) {
    setActiveTab(tab);
    setSearchParams({ tab });
  }

  return (
    <div className="page-wrap repository-workspace-page">

      <div className="workspace-header">
        <div>
          <span className="eyebrow">REPOSITORY WORKSPACE</span>

          <h1>
            {owner} <span>/</span> {repo}
          </h1>

          <p>
            <GitBranch size={13} />
            Connected GitHub repository
          </p>
        </div>
      </div>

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

      <div className="workspace-tab-content">

        {activeTab === 'chat' && (
          <Chat
            key={`${owner}/${repo}`}
            owner={owner}
            repo={repo}
          />
        )}

        {activeTab === 'explorer' && (
          <RepositoryExplorer
            key={`${owner}/${repo}`}
            owner={owner}
            repo={repo}
            showChat={false}
          />
        )}

        {activeTab === 'bugs' && (
          <BugReports
            owner={owner}
            repo={repo}
          />
        )}

      </div>
    </div>
  );
}
