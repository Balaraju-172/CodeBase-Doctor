
const API_URL = import.meta.env.VITE_API_URL || "http://localhost:3001";
/**
 * Sends a question to the Node.js backend.
 *
 * owner and repo identify which repository
 * the user wants to chat with.
 */
export async function sendChatMessage({
    owner,
    repo,
    question
}) {
    console.log(`Sending question to backend for ${owner}/${repo}:`, question);
    const response = await fetch(
        `${API_URL}/api/repositories/${owner}/${repo}/chat`,
        {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                owner,
                repo,
                question
            })
        }
    );

    const result = await response.json();

    console.log("BACKEND FULL RESPONSE:", result);
    console.log("RESPONSE KEYS:", Object.keys(result));

    if (!response.ok) {
        throw new Error(
            result.message || result.detail || "Failed to get AI response"
        );
    }

    return result;
}
