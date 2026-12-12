const RAG_SERVICE_URL = "http://127.0.0.1:8000";

export const sendRepositoryToRag = async (owner, repo, files) => {
    try {
        const response = await fetch(`${RAG_SERVICE_URL}/ingest`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                owner,
                repo,
                files
            })
        });

        if (!response.ok) {
            throw new Error(`RAG service error: ${response.status}`);
        }

        return await response.json();

    } catch (error) {
        console.error("Failed to send repository to RAG:-----------", error.message);
        throw error;
    }
};


const RAG_API_URL =
    process.env.RAG_API_URL || "http://127.0.0.1:8000";

/**
 * Searches the indexed repository in ChromaDB.
 *
 * This function does NOT generate an AI answer.
 * It only retrieves relevant code chunks.
 */


export async function searchRepository(owner, repo, question) {
    console.log("SEARCH FUNCTION ENTERED");

    try {
        console.log("Searching repository:", owner, repo);
        console.log("Question:", question);
        console.log("URL:", `${RAG_SERVICE_URL}/search`);

        const response = await fetch(`${RAG_SERVICE_URL}/search`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                owner,
                repo,
                query: question,
                top_k: 5
            })
        });

        console.log("SEARCH HTTP STATUS:", response.status);

        const result = await response.json();

        console.log("SEARCH RESULT:", result);

        if (!response.ok) {
            throw new Error(result.detail || "RAG search failed");
        }

        return result;

    } catch (error) {
        console.error("SEARCH ERROR:", error);
        console.error("ERROR CAUSE:", error.cause);
        throw error;
    }
}
