
from vectorstore.chroma_store import collection
from embeddings.embedding_model import generate_query_embedding


def search_repository(owner, repo, query, top_k=5):
    """
    Search for code chunks relevant to a user's question.

    owner : GitHub username
    repo  : Repository name
    query : User's question
    top_k : Number of matching chunks
    """

    # Convert user's question into an embedding
    query_embedding = generate_query_embedding(query)
    print(f"Query embedding generated for query******: {query}")

    repo_id = f"{owner}/{repo}"

    # Search ChromaDB for semantically similar code
    results = collection.query(
        query_embeddings=[query_embedding],
        n_results=top_k,
        where={"repo_id": repo_id}
    )

    retrieved_chunks = []

    # Extract the matching documents and metadata
    for index, document in enumerate(
        results["documents"][0]
    ):

        metadata = results["metadatas"][0][index]

        retrieved_chunks.append({
            "content": document,
            "file_path": metadata["file_path"],
            "start_line": metadata["start_line"],
            "end_line": metadata["end_line"]
        })

    return retrieved_chunks
