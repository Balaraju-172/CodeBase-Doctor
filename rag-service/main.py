
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
from typing import List
from datetime import datetime
import time
import logging

# Import our separate RAG modules
from ingestion.chunk_code import chunk_code
from embeddings.embedding_model import generate_embeddings
from vectorstore.chroma_store import store_chunks
from retrieval.search import search_repository


# ---------------------------------------
# Logging configuration
# ---------------------------------------

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)s | %(message)s",
    datefmt="%H:%M:%S"
)

logger = logging.getLogger("CodeBaseDoctor")


def log(message):
    logger.info(message)


# ---------------------------------------
# Create FastAPI application
# ---------------------------------------

app = FastAPI(
    title="CodeBase Doctor RAG Service",
    description="Repository code ingestion and retrieval API",
    version="1.0.0"
)


# ---------------------------------------
# Request data models
# ---------------------------------------

class RepositoryFile(BaseModel):
    path: str
    content: str


class RepositoryRequest(BaseModel):
    owner: str
    repo: str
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
    log("Health check requested")

    return {
        "status": "RAG service is running"
    }


# ---------------------------------------
# Repository ingestion endpoint
# ---------------------------------------

@app.post("/ingest")
def ingest_repository(data: RepositoryRequest):

    start_time = time.perf_counter()

    repository = f"{data.owner}/{data.repo}"

    log("=" * 60)
    log(f"INGESTION STARTED: {repository}")
    log(f"Files received: {len(data.files)}")

    try:

        all_chunks = []

        # Step 1: Process repository files
        log("[1/4] Splitting repository files into chunks...")

        for file in data.files:

            file_chunks = chunk_code(
                file_path=file.path,
                content=file.content,
                chunk_size=40,
                overlap=5
            )

            all_chunks.extend(file_chunks)

        log(f"Chunking completed. Total chunks: {len(all_chunks)}")

        if not all_chunks:

            log("No chunks generated. Ingestion stopped.")

            return {
                "message": "No code chunks found",
                "total_chunks": 0
            }

        # Step 2: Extract chunk content
        log("[2/4] Extracting chunk text...")

        chunk_texts = [
            chunk["content"]
            for chunk in all_chunks
        ]

        # Step 3: Generate embeddings
        log("[3/4] Generating embeddings...")

        embedding_start = time.perf_counter()

        embeddings = generate_embeddings(chunk_texts)

        embedding_time = time.perf_counter() - embedding_start

        log(
            f"Embeddings generated successfully in "
            f"{embedding_time:.2f} seconds"
        )

        # Step 4: Store in ChromaDB
        log("[4/4] Storing chunks and embeddings in ChromaDB...")

        stored_count = store_chunks(
            owner=data.owner,
            repo=data.repo,
            chunks=all_chunks,
            embeddings=embeddings
        )

        total_time = time.perf_counter() - start_time

        log(f"ChromaDB storage completed. Stored chunks: {stored_count}")
        log(f"INGESTION COMPLETED in {total_time:.2f} seconds")
        log("=" * 60)

        return {
            "message": "Repository successfully indexed",
            "repository": repository,
            "total_files": len(data.files),
            "total_chunks": stored_count,
            "processing_time_seconds": round(total_time, 2)
        }

    except Exception as error:

        logger.exception(f"INGESTION FAILED: {repository}")

        raise HTTPException(
            status_code=500,
            detail=str(error)
        )


# ---------------------------------------
# Repository search endpoint
# ---------------------------------------

@app.post("/search")
def search_code(data: SearchRequest):

    start_time = time.perf_counter()

    repository = f"{data.owner}/{data.repo}"

    log("=" * 60)
    log(f"QUESTION RECEIVED FOR: {repository}")
    log(f"Question: {data.query}")
    log(f"Requested top_k: {data.top_k}")

    try:

        # Step 1: Start retrieval
        log("[1/2] Starting repository retrieval...")

        search_start = time.perf_counter()

        results = search_repository(
            owner=data.owner,
            repo=data.repo,
            query=data.query,
            top_k=data.top_k
        )

        search_time = time.perf_counter() - search_start

        log(f"[2/2] Retrieval completed in {search_time:.2f} seconds")
        log(f"Relevant chunks returned: {len(results)}")

        for index, result in enumerate(results, start=1):
            file_path = result.get("file_path", result.get("path", "Unknown file"))
            log(f"Chunk {index}: {file_path}")

        total_time = time.perf_counter() - start_time

        log(f"RAG SEARCH COMPLETED in {total_time:.2f} seconds")
        log("=" * 60)

        return {
            "query": data.query,
            "total_results": len(results),
            "results": results,
            "processing_time_seconds": round(total_time, 2)
        }

    except Exception as error:

        logger.exception(f"RAG SEARCH FAILED: {repository}")

        raise HTTPException(
            status_code=500,
            detail=str(error)
        )
