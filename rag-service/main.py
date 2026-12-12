
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
from typing import List

# Import our separate RAG modules
from ingestion.chunk_code import chunk_code
from embeddings.embedding_model import generate_embeddings
from vectorstore.chroma_store import store_chunks
from retrieval.search import search_repository


# Create FastAPI application
app = FastAPI(
    title="CodeBase Doctor RAG Service",
    description="Repository code ingestion and retrieval API",
    version="1.0.0"
)


# ---------------------------------------
# Request data models
# ---------------------------------------

class RepositoryFile(BaseModel):
    # Original GitHub file path
    path: str

    # Actual source code
    content: str


class RepositoryRequest(BaseModel):
    # GitHub username
    owner: str

    # Repository name
    repo: str

    # List of repository files
    files: List[RepositoryFile]


class SearchRequest(BaseModel):
    owner: str
    repo: str
    query: str
    top_k: int = 5


# ---------------------------------------
# Health check endpoint
# ---------------------------------------

@app.get("/health")
def health_check():

    return {
        "status": "RAG service is running"
    }


# ---------------------------------------
# Repository ingestion endpoint
# ---------------------------------------

@app.post("/ingest")
def ingest_repository(data: RepositoryRequest):

    try:

        all_chunks = []

        # Step 1: Process every repository file
        for file in data.files:

            # Divide source code into smaller chunks
            file_chunks = chunk_code(
                file_path=file.path,
                content=file.content,
                chunk_size=40,
                overlap=5
            )

            # Add generated chunks to the main list
            all_chunks.extend(file_chunks)

        # Stop if no chunks were generated
        if not all_chunks:

            return {
                "message": "No code chunks found",
                "total_chunks": 0
            }

        # Step 2: Extract text from all chunks
        chunk_texts = [
            chunk["content"]
            for chunk in all_chunks
        ]

        # Step 3: Generate embeddings
        embeddings = generate_embeddings(chunk_texts)

        # Step 4: Store chunks and vectors in ChromaDB
        stored_count = store_chunks(
            owner=data.owner,
            repo=data.repo,
            chunks=all_chunks,
            embeddings=embeddings
        )

        # Step 5: Return success response
        return {
            "message": "Repository successfully indexed",
            "repository": f"{data.owner}/{data.repo}",
            "total_files": len(data.files),
            "total_chunks": stored_count
        }

    except Exception as error:

        # Convert internal errors into HTTP 500 response
        raise HTTPException(
            status_code=500,
            detail=str(error)
        )


# ---------------------------------------
# Repository search endpoint
# ---------------------------------------

@app.post("/search")
def search_code(data: SearchRequest):
    print("search_code called with:", data.dict())
    try:

        # Retrieve relevant code chunks
        results = search_repository(
            owner=data.owner,
            repo=data.repo,
            query=data.query,
            top_k=data.top_k
        )

        return {
            "query": data.query,
            "total_results": len(results),
            "results": results
        }

    except Exception as error:

        raise HTTPException(
            status_code=500,
            detail=str(error)
        )
