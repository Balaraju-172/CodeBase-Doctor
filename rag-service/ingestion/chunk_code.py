
def chunk_code(file_path, content, chunk_size=40, overlap=5):
    """
    Split source code into smaller chunks.

    file_path : Original file path
    content   : Complete source code
    chunk_size: Number of lines in each chunk
    overlap   : Number of repeated lines between chunks
    """

    # Convert complete code into individual lines
    lines = content.splitlines()

    chunks = []

    # Starting line of the current chunk
    start = 0

    while start < len(lines):

        # Calculate ending position
        end = start + chunk_size

        # Extract current chunk
        chunk_lines = lines[start:end]

        # Convert lines back into a string
        chunk_content = "\n".join(chunk_lines)

        # Store chunk with useful metadata
        chunks.append({
            "file_path": file_path,
            "content": chunk_content,
            "start_line": start + 1,
            "end_line": min(end, len(lines))
        })

        # Move forward while preserving overlap
        start += chunk_size - overlap

    return chunks
