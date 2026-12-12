
import chromadb
import hashlib


# Create a persistent ChromaDB client.
# Data will be saved on disk, so it survives server restarts.

client = chromadb.PersistentClient(
    path="./chroma_data"
)


# Create or access our collection.
# A collection is similar to a table in a normal database.

collection = client.get_or_create_collection(
    name="repository_code",
    metadata={"hnsw:space": "cosine"}
)


def store_chunks(owner, repo, chunks, embeddings):
    """
    Store code chunks and their embeddings in ChromaDB.

    owner     : GitHub username
    repo      : Repository name
    chunks    : List of code chunks
    embeddings: Corresponding vectors
    """

    repo_id = f"{owner}/{repo}"

    # Remove old chunks of this repository before inserting
    # the latest analysis, avoiding stale code results.
    collection.delete(
        where={"repo_id": repo_id}
    )

    ids = []
    documents = []
    metadatas = []

    for index, chunk in enumerate(chunks):

        # Create a stable unique ID for each chunk.
        # Including content makes changed chunks get new IDs.
        unique_text = (
            f"{repo_id}:{chunk['file_path']}:"
            f"{index}:{chunk['content']}"
        )

        chunk_id = hashlib.sha256(
            unique_text.encode("utf-8")
        ).hexdigest()

        ids.append(chunk_id)

        # Original code content
        documents.append(chunk["content"])

        # Extra information about the code
        metadatas.append({
            "repo_id": repo_id,
            "owner": owner,
            "repo": repo,
            "file_path": chunk["file_path"],
            "start_line": chunk["start_line"],
            "end_line": chunk["end_line"]
        })

    # Insert chunks and their pre-generated embeddings
    if ids:
        collection.upsert(
            ids=ids,
            documents=documents,
            metadatas=metadatas,
            embeddings=embeddings
        )

    return len(ids)
