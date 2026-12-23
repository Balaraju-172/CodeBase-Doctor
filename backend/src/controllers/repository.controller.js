import { analyzeCode } from '../utils/codeAnalyzer.js';
import { analyzeDependencies } from '../utils/dependencyAnalyzer.js';
import path from 'node:path';
import { sendRepositoryToRag } from '../utils/ragClient.js';


export const connectRepository = async (req, res) => {
  try {
    const { repoUrl } = req.body;

    // Step 1: Check whether URL is provided
    if (!repoUrl) {
      return res.status(400).json({
        success: false,
        message: 'Repository URL is required'
      });
    }

    // Step 2: Validate GitHub URL
    const url = new URL(repoUrl);

    if (
      url.hostname !== 'github.com' ||
      url.protocol !== 'https:'
    ) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a valid GitHub URL'
      });
    }

    const parts = url.pathname.split('/').filter(Boolean);

    if (parts.length !== 2) {
      return res.status(400).json({
        success: false,
        message: 'Invalid repository URL format'
      });
    }

    const owner = parts[0];
    const repo = parts[1].replace(/\.git$/, '');

    // Step 3: Check repository using GitHub API
    const githubResponse = await fetch(
      `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`,
      {
        headers: {
          Accept: 'application/vnd.github+json',
          ...(process.env.GITHUB_TOKEN && {
            Authorization: `Bearer ${process.env.GITHUB_TOKEN}`
          })
        }
      }
    );

    // Step 4: Handle repository access errors
    if (githubResponse.status === 404) {
      return res.status(404).json({
        success: false,
        message: 'Repository not found or you do not have permission to access it'
      });
    }

    if (githubResponse.status === 401) {
      return res.status(401).json({
        success: false,
        message: 'Invalid GitHub token'
      });
    }

    if (githubResponse.status === 403) {
      return res.status(403).json({
        success: false,
        message: 'GitHub access denied or API rate limit exceeded'
      });
    }

    if (!githubResponse.ok) {
      return res.status(githubResponse.status).json({
        success: false,
        message: 'Unable to verify GitHub repository'
      });
    }

    // Step 5: Get repository details
    const repository = await githubResponse.json();

    // Step 6: Send success response
    return res.status(200).json({
      success: true,
      message: 'Repository verified and access confirmed',
      data: {
        repoUrl,
        owner,
        repo,
        fullName: repository.full_name,
        private: repository.private,
        defaultBranch: repository.default_branch,
        access: 'granted'
      }
    });

  } catch (error) {
    return res.status(400).json({
      success: false,
      message: 'Invalid URL'
    });
  }
};





// Get repository details from GitHub repository
export const getRepositoryDetails = async (req, res) => {
  try {
    const { owner, repo } = req.params;

    const githubResponse = await fetch(
      `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`,
      {
        headers: {
          Accept: 'application/vnd.github+json'
        }
      }
    );

    if (githubResponse.status === 404) {
      return res.status(404).json({
        success: false,
        message: 'Repository not found'
      });
    }

    if (!githubResponse.ok) {
      return res.status(githubResponse.status).json({
        success: false,
        message: 'Failed to fetch repository details from GitHub'
      });
    }

    const githubData = await githubResponse.json();

    return res.status(200).json({
      success: true,
      message: 'Repository details fetched successfully',
      data: {
        name: githubData.name,
        fullName: githubData.full_name,
        description: githubData.description,
        language: githubData.language,
        stars: githubData.stargazers_count,
        defaultBranch: githubData.default_branch,
        htmlUrl: githubData.html_url
      }
    });

  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
};



// Get repository tree from GitHub repository
export const getRepositoryTree = async (req, res) => {
  try {
    const { owner, repo } = req.params;

    // Step 1: Get repository details to find default branch
    const repoResponse = await fetch(
      `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`,
      {
        headers: {
          Accept: 'application/vnd.github+json'
        }
      }
    );

    if (!repoResponse.ok) {
      return res.status(repoResponse.status).json({
        success: false,
        message: 'Repository not found or GitHub request failed'
      });
    }

    const repoData = await repoResponse.json();
    const branch = repoData.default_branch;

    // Step 2: Fetch complete repository tree
    const treeResponse = await fetch(
      `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/git/trees/${encodeURIComponent(branch)}?recursive=1`,
      {
        headers: {
          Accept: 'application/vnd.github+json'
        }
      }
    );

    if (!treeResponse.ok) {
      return res.status(treeResponse.status).json({
        success: false,
        message: 'Failed to fetch repository tree'
      });
    }

    const treeData = await treeResponse.json();

    // Step 3: Convert GitHub types into simple file/folder types
    const files = treeData.tree.map((item) => ({
      path: item.path,
      type: item.type === 'tree' ? 'folder' : 'file'
    }));

    const totalFiles = files.filter(
      (item) => item.type === 'file'
    ).length;

    const totalFolders = files.filter(
      (item) => item.type === 'folder'
    ).length;

    return res.status(200).json({
      success: true,
      message: 'Repository tree fetched successfully',
      data: {
        repository: repoData.full_name,
        branch,
        totalFiles,
        totalFolders,
        files
      }
    });

  } catch (error) {
    console.error('Repository Tree Error:', error);

    return res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
};




// Get file contnent from GitHub repository
export const getFileContent = async (req, res) => {
  try {
    const { owner, repo } = req.params;
    const { path } = req.query;

    // Validate file path
    if (!path) {
      return res.status(400).json({
        success: false,
        message: 'File path is required'
      });
    }

    // Fetch file content from GitHub
    const githubResponse = await fetch(
      `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${path
        .split('/')
        .map(encodeURIComponent)
        .join('/')}`,
      {
        headers: {
            Accept: 'application/vnd.github+json',
            ...(process.env.GITHUB_TOKEN && {
            Authorization: `Bearer ${process.env.GITHUB_TOKEN}`
      })
    }
      }
    );

    if (githubResponse.status === 404) {
      return res.status(404).json({
        success: false,
        message: 'File not found'
      });
    }

    if (!githubResponse.ok) {
      return res.status(githubResponse.status).json({
        success: false,
        message: 'Failed to fetch file from GitHub'
      });
    }

    const fileData = await githubResponse.json();

    // Check whether the requested path is a file
    if (Array.isArray(fileData) || fileData.type !== 'file') {
      return res.status(400).json({
        success: false,
        message: 'The requested path is not a file'
      });
    }

    // GitHub returns Base64 encoded content
    if (!fileData.content || fileData.encoding !== 'base64') {
      return res.status(415).json({
        success: false,
        message: 'File content is not available in supported format'
      });
    }

    const content = Buffer
      .from(fileData.content.replace(/\s/g, ''), 'base64')
      .toString('utf-8');

    return res.status(200).json({
      success: true,
      message: 'File content fetched successfully',
      data: {
        fileName: fileData.name,
        path: fileData.path,
        size: fileData.size,
        content
      }
    });

  } catch (error) {
    console.error('Get File Content Error:', error);

    return res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
};




export const analyzeRepository = async (req, res) => {
  try {
    const { owner, repo } = req.params;

    // GitHub authentication headers
    const githubHeaders = {
      Accept: "application/vnd.github+json"
    };

    // Add token only when available
    if (process.env.GITHUB_TOKEN) {
      githubHeaders.Authorization =
        `Bearer ${process.env.GITHUB_TOKEN}`;
    }

    // --------------------------------------------------
    // STEP 1: Get repository details
    // --------------------------------------------------

    const repoResponse = await fetch(
      `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`,
      { headers: githubHeaders }
    );

    if (!repoResponse.ok) {
      const errorBody = await repoResponse.text();

      console.log("GitHub Status:", repoResponse.status);
      console.log("GitHub Error:", errorBody);

      return res.status(repoResponse.status).json({
        success: false,
        message: "Failed to fetch repository details",
        error: errorBody
      });
    }

    const repoData = await repoResponse.json();
    const branch = repoData.default_branch;

    // --------------------------------------------------
    // STEP 2: Fetch complete repository tree
    // --------------------------------------------------

    const treeResponse = await fetch(
      `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/git/trees/${encodeURIComponent(branch)}?recursive=1`,
      { headers: githubHeaders }
    );

    if (!treeResponse.ok) {
      const errorBody = await treeResponse.text();

      console.log("GitHub Status:", treeResponse.status);
      console.log("GitHub Error:", errorBody);

      return res.status(treeResponse.status).json({
        success: false,
        message: "Failed to fetch repository tree",
        error: errorBody
      });
    }

    const treeData = await treeResponse.json();

    if (treeData.truncated) {
      console.warn(
        "WARNING: GitHub returned a truncated repository tree"
      );
    }

    // --------------------------------------------------
    // STEP 3: Define supported text-based file formats
    // --------------------------------------------------

    const supportedExtensions = [
      // JavaScript
      ".js", ".jsx", ".mjs", ".cjs",

      // TypeScript
      ".ts", ".tsx", ".mts", ".cts",

      // Python
      ".py", ".ipynb",

      // Java
      ".java", ".properties",

      // C / C++
      ".c", ".h", ".cpp", ".hpp", ".cc", ".hh",

      // Web
      ".html", ".htm", ".css", ".scss",
      ".sass", ".less", ".vue", ".svelte",
      ".svg",

      // Backend languages
      ".go", ".rs", ".php", ".rb",
      ".cs", ".kt", ".kts", ".dart", ".swift",

      // Database
      ".sql",

      // Configuration
      ".json", ".yaml", ".yml", ".toml",
      ".xml", ".ini", ".conf", ".config",

      // Documentation
      ".md", ".mdx", ".txt", ".rst", ".adoc",

      // DevOps / Scripts
      ".sh", ".bash", ".zsh", ".bat",
      ".ps1", ".tf", ".gradle",

      // Dependency files
      ".lock", ".sum", ".mod",

      // Other useful text formats
      ".graphql", ".gql", ".proto",
      ".csv", ".env.example"
    ];

    // Useful files without extensions
    const supportedFileNames = [
      "dockerfile",
      "makefile",
      "readme",
      "license",
      "notice",
      "procfile",
      "jenkinsfile",
      "gemfile",
      "rakefile",
      "justfile",
      "cargo.lock",
      "go.sum",
      "go.mod"
    ];

    // --------------------------------------------------
    // STEP 4: Exclude unnecessary folders
    // --------------------------------------------------

    const excludedFolders = [
      "node_modules",
      "dist",
      "build",
      ".next",
      "coverage",
      ".git",
      "vendor",
      "__pycache__",
      ".venv",
      "venv",
      "target",
      ".terraform",
      ".pytest_cache",
      ".mypy_cache"
    ];

    // Files we should never ingest
    const excludedExtensions = [
      ".png", ".jpg", ".jpeg", ".gif",
      ".webp", ".ico", ".mp4", ".mp3",
      ".pdf", ".zip", ".rar", ".7z",
      ".exe", ".dll", ".so", ".bin",
      ".woff", ".woff2", ".ttf", ".otf",
      ".class", ".jar", ".pyc",
      ".pem", ".key", ".p12", ".pfx",
      ".jks", ".keystore"
    ];

    // --------------------------------------------------
    // STEP 5: Filter repository files
    // --------------------------------------------------

    const maxFileSize = 1024 * 1024; // 1 MB per file
    const maxFiles = 500;

    const allSupportedFiles = treeData.tree.filter((item) => {
      if (item.type !== "blob") {
        return false;
      }

      const filePath = item.path;
      const fileName = filePath.split("/").pop().toLowerCase();

      const extension = fileName.includes(".")
        ? "." + fileName.split(".").pop()
        : "";

      const pathParts = filePath
        .split("/")
        .map((part) => part.toLowerCase());

      // Exclude unwanted folders at any nesting level
      if (
        pathParts.some((part) =>
          excludedFolders.includes(part)
        )
      ) {
        return false;
      }

      // Never ingest actual environment files
      if (
        fileName === ".env" ||
        (
          fileName.startsWith(".env.") &&
          ![
            ".env.example",
            ".env.sample",
            ".env.template"
          ].includes(fileName)
        )
      ) {
        return false;
      }

      // Exclude binary and sensitive file extensions
      if (excludedExtensions.includes(extension)) {
        return false;
      }

      // Check whether extension or filename is supported
      const isSupported =
        supportedExtensions.includes(extension) ||
        supportedFileNames.includes(fileName);

      if (!isSupported) {
        return false;
      }

      // Avoid oversized files
      if (
        typeof item.size !== "number" ||
        item.size > maxFileSize
      ) {
        return false;
      }

      return true;
    });

    // Limit ingestion to avoid excessive GitHub API requests
    const selectedFiles = allSupportedFiles.slice(0, maxFiles);

    console.log("Total supported files:", allSupportedFiles.length);
    console.log("Selected files:", selectedFiles.length);

    // --------------------------------------------------
    // STEP 6: Fetch file contents for RAG
    // --------------------------------------------------

    const ragFiles = [];
    const fileResults = [];

    let skippedFiles = 0;

    for (const file of selectedFiles) {
      console.log("Fetching:", file.path);

      const fileResponse = await fetch(
        `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${file.path
          .split("/")
          .map(encodeURIComponent)
          .join("/")}`,
        {
          headers: githubHeaders
        }
      );

      if (!fileResponse.ok) {
        console.log(
          "Failed to fetch:",
          file.path,
          fileResponse.status
        );

        skippedFiles++;
        continue;
      }

      const fileData = await fileResponse.json();

      if (
        fileData.type !== "file" ||
        fileData.encoding !== "base64" ||
        !fileData.content
      ) {
        skippedFiles++;
        continue;
      }

      // Decode Base64 content
      const content = Buffer
        .from(
          fileData.content.replace(/\s/g, ""),
          "base64"
        )
        .toString("utf-8");

      // Skip binary content accidentally returned as text
      if (content.includes("\u0000")) {
        skippedFiles++;
        continue;
      }

      // Add every supported text file to RAG
      ragFiles.push({
        path: file.path,
        content
      });

      // ------------------------------------------------
      // STEP 7: Static analysis only for supported code
      // ------------------------------------------------

      const fileName = file.path.split("/").pop().toLowerCase();

      const extension = fileName.includes(".")
        ? "." + fileName.split(".").pop()
        : "";

      const analyzableExtensions = [
        ".js", ".jsx", ".mjs", ".cjs",
        ".ts", ".tsx", ".mts", ".cts"
      ];

      if (analyzableExtensions.includes(extension)) {
        try {
          const analysis = analyzeCode(content, file.path);
          fileResults.push(analysis);
        } catch (analysisError) {
          console.error(
            "Static analysis failed:",
            file.path,
            analysisError.message
          );
        }
      }
    }

    // --------------------------------------------------
    // STEP 8: Send all fetched text files to RAG service
    // --------------------------------------------------

    let ragResult = null;

    try {
      console.log("BEFORE RAG INGESTION");
      console.log("Total RAG files:", ragFiles.length);

      ragResult = await sendRepositoryToRag(
        owner,
        repo,
        ragFiles
      );

      console.log("AFTER RAG INGESTION:", ragResult);

    } catch (ragError) {
      console.error(
        "RAG service error:",
        ragError.message
      );
    }

    // --------------------------------------------------
    // STEP 9: Calculate static analysis summary
    // --------------------------------------------------

    const summary = fileResults.reduce(
      (total, file) => {
        total.functionsFound += file.functionsFound;
        total.importsFound += file.importsFound;
        total.exportsFound += file.exportsFound;
        total.potentialIssues += file.potentialIssues.length;

        return total;
      },
      {
        functionsFound: 0,
        importsFound: 0,
        exportsFound: 0,
        potentialIssues: 0
      }
    );

    // --------------------------------------------------
    // STEP 10: Return response
    // --------------------------------------------------

    return res.status(200).json({
      success: true,
      message: "Repository analysis completed",

      data: {
        repository: repoData.full_name,
        branch,

        totalSupportedFiles: allSupportedFiles.length,
        selectedFiles: selectedFiles.length,
        fetchedFiles: ragFiles.length,
        skippedFiles,

        fileLimitReached:
          allSupportedFiles.length > maxFiles,

        staticAnalysisFiles: fileResults.length,

        summary,
        files: fileResults,

        rag: {
          success: ragResult !== null,
          result: ragResult
        }
      }
    });

  } catch (error) {
    console.error("Repository Analysis Error:", error);

    return res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message
    });
  }
};






const resolveLocalDependency = (
  sourceFile,
  specifier,
  availableFiles
) => {
  // Convert relative import into repository-relative path
  const basePath = path.posix.normalize(
    path.posix.join(path.posix.dirname(sourceFile), specifier)
  );

  const candidates = [basePath];

  // Check common extensions if import has no extension
  if (!path.posix.extname(basePath)) {
    const extensions = ['.js', '.jsx', '.ts', '.tsx'];

    for (const extension of extensions) {
      candidates.push(`${basePath}${extension}`);
    }

    for (const extension of extensions) {
      candidates.push(`${basePath}/index${extension}`);
    }
  }

  return (
    candidates.find((candidate) => availableFiles.has(candidate)) || null
  );
};


// Repository Dependency Analysis API
export const getRepositoryDependencies = async (req, res) => {
  try {
    const { owner, repo } = req.params;

    // Step 1: Fetch repository details
    const repoResponse = await fetch(
      `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`,
      {
        headers: {
          Accept: 'application/vnd.github+json',
          Authorization: `Bearer ${process.env.GITHUB_TOKEN}`
        }
      }
    );

    if (!repoResponse.ok) {
      return res.status(repoResponse.status).json({
        success: false,
        message: 'Failed to fetch repository details',
        error: await repoResponse.text()
      });
    }

    const repoData = await repoResponse.json();
    const branch = repoData.default_branch;

    // Step 2: Fetch repository tree
    const treeResponse = await fetch(
      `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/git/trees/${encodeURIComponent(branch)}?recursive=1`,
      {
        headers: {
          Accept: 'application/vnd.github+json',
          Authorization: `Bearer ${process.env.GITHUB_TOKEN}`
        }
      }
    );

    if (!treeResponse.ok) {
      return res.status(treeResponse.status).json({
        success: false,
        message: 'Failed to fetch repository tree',
        error: await treeResponse.text()
      });
    }

    const treeData = await treeResponse.json();

    // Step 3: Select supported source files
    const supportedExtensions = ['.js', '.jsx', '.ts', '.tsx'];

    const excludedFolders = [
      'node_modules',
      'dist',
      'build',
      '.next',
      'coverage'
    ];

    const selectedFiles = treeData.tree
      .filter((item) => {
        const hasSupportedExtension = supportedExtensions.some(
          (extension) => item.path.endsWith(extension)
        );

        const isExcluded = item.path
          .split('/')
          .some((folder) => excludedFolders.includes(folder));

        return (
          item.type === 'blob' &&
          hasSupportedExtension &&
          !isExcluded &&
          item.size <= 1024 * 1024
        );
      })
      .slice(0, 20);

    // Step 4: Fetch file content and extract dependencies
    const fileResults = [];

    for (const file of selectedFiles) {
      const fileResponse = await fetch(
        `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${file.path
          .split('/')
          .map(encodeURIComponent)
          .join('/')}`,
        {
          headers: {
            Accept: 'application/vnd.github+json',
            Authorization: `Bearer ${process.env.GITHUB_TOKEN}`
          }
        }
      );

      if (!fileResponse.ok) {
        console.log(
          `Failed to fetch ${file.path}:`,
          fileResponse.status
        );
        continue;
      }

      const fileData = await fileResponse.json();

      if (
        fileData.type !== 'file' ||
        fileData.encoding !== 'base64' ||
        !fileData.content
      ) {
        continue;
      }

      const content = Buffer
        .from(fileData.content.replace(/\s/g, ''), 'base64')
        .toString('utf-8');

      const analysis = analyzeDependencies(content, file.path);

      fileResults.push(analysis);
    }

    // Step 5: Store available repository file paths
    const availableFiles = new Set(
      fileResults.map((file) => file.filePath)
    );

    // Step 6: Resolve local dependencies
    const dependencies = fileResults.map((file) => {
      const resolvedDependencies = file.dependencies.map((dependency) => {
        if (dependency.type === 'external') {
          return {
            ...dependency,
            resolvedPath: null
          };
        }

        const resolvedPath = resolveLocalDependency(
          file.filePath,
          dependency.specifier,
          availableFiles
        );

        return {
          ...dependency,
          resolvedPath
        };
      });

      return {
        filePath: file.filePath,
        dependenciesFound: resolvedDependencies.length,
        dependencies: resolvedDependencies
      };
    });

    // Step 7: Calculate summary
    const allDependencies = dependencies.flatMap(
      (file) => file.dependencies
    );

    const summary = {
      analyzedFiles: dependencies.length,
      totalDependencies: allDependencies.length,

      localDependencies: allDependencies.filter(
        (item) => item.type === 'local'
      ).length,

      externalDependencies: allDependencies.filter(
        (item) => item.type === 'external'
      ).length,

      unresolvedLocalDependencies: allDependencies.filter(
        (item) => item.type === 'local' && !item.resolvedPath
      ).length
    };

    // Step 8: Send response
    return res.status(200).json({
      success: true,
      message: 'Dependency analysis completed',
      data: {
        repository: repoData.full_name,
        branch,
        summary,
        dependencies
      }
    });

  } catch (error) {
    console.error('Dependency Analysis Error:', error);

    return res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
};

