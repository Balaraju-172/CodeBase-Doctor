
from sentence_transformers import SentenceTransformer


# Load the embedding model only once.
# Loading the model repeatedly is expensive.

model = SentenceTransformer("all-MiniLM-L6-v2")


def generate_embeddings(texts):
    """
    Convert a list of text chunks into numerical vectors.

    texts:
        ["first code chunk", "second code chunk"]

    Returns:
        List of embedding vectors.
    """

    # Generate embeddings for all input texts
    embeddings = model.encode(
        texts,
        convert_to_numpy=True,
        show_progress_bar=False
    )

    # Convert NumPy arrays into Python lists
    return embeddings.tolist()


def generate_query_embedding(query):
    """
    Generate an embedding for a user's question.
    """

    embedding = model.encode(
        query,
        convert_to_numpy=True
    )

    return embedding.tolist()
