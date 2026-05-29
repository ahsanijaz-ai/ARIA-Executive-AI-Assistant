"""
RAG Service — Proper Retrieval-Augmented Generation using FAISS + Gemini Embeddings.

Pipeline:
  1. chunk_text()       — splits document into overlapping chunks
  2. build_vector_store() — embeds chunks with Gemini, saves FAISS index to disk
  3. retrieve_context()  — embeds query, finds top-K similar chunks via cosine similarity
"""

import os
import pickle
import numpy as np
from pathlib import Path
from typing import List

# ─── Config ──────────────────────────────────────────────────────────────────

VECTOR_STORE_DIR = Path(__file__).parent / "vector_stores"
VECTOR_STORE_DIR.mkdir(exist_ok=True)

CHUNK_SIZE    = 800   # characters per chunk
CHUNK_OVERLAP = 150   # overlap between consecutive chunks
TOP_K         = 5     # number of chunks to retrieve per query


# ─── Chunking ────────────────────────────────────────────────────────────────

def chunk_text(text: str) -> List[str]:
    """
    Split document text into overlapping chunks.
    Returns a list of text chunks.
    """
    text = " ".join(text.split())   # normalize whitespace
    chunks = []
    start  = 0

    while start < len(text):
        end   = start + CHUNK_SIZE
        chunk = text[start:end]
        if chunk.strip():
            chunks.append(chunk.strip())
        start += CHUNK_SIZE - CHUNK_OVERLAP

    return chunks


# ─── Embeddings ──────────────────────────────────────────────────────────────

def _get_embeddings(texts: List[str]) -> np.ndarray:
    """
    Generate Gemini embeddings for a list of texts.
    Returns a (N, D) float32 numpy array.
    """
    from langchain_google_genai import GoogleGenerativeAIEmbeddings

    embedder = GoogleGenerativeAIEmbeddings(
        model="models/embedding-001",
        google_api_key=os.getenv("GEMINI_API_KEY"),
    )
    vectors = embedder.embed_documents(texts)
    return np.array(vectors, dtype="float32")


# ─── Vector Store ────────────────────────────────────────────────────────────

def build_vector_store(doc_id: int, text: str) -> int:
    """
    Chunk the document, embed each chunk, build a FAISS index, and save to disk.
    Returns the number of chunks created.
    """
    import faiss

    chunks = chunk_text(text)
    if not chunks:
        raise ValueError("Document produced no chunks — is it a scanned/image PDF?")

    print(f"[RAG] Building vector store for doc {doc_id}: {len(chunks)} chunks")
    vectors = _get_embeddings(chunks)

    # L2-normalize for cosine similarity via inner product
    faiss.normalize_L2(vectors)

    dim   = vectors.shape[1]
    index = faiss.IndexFlatIP(dim)   # Inner Product (cosine after normalisation)
    index.add(vectors)

    # Persist index and raw chunks to disk
    index_path  = VECTOR_STORE_DIR / f"{doc_id}.faiss"
    chunks_path = VECTOR_STORE_DIR / f"{doc_id}.pkl"

    faiss.write_index(index, str(index_path))
    with open(chunks_path, "wb") as f:
        pickle.dump(chunks, f)

    print(f"[RAG] Saved vector store → {index_path}")
    return len(chunks)


def retrieve_context(doc_id: int, query: str, top_k: int = TOP_K) -> str:
    """
    Embed the query, search the FAISS index for the doc, and return the
    top-K most relevant chunks joined as a single context string.
    """
    import faiss

    index_path  = VECTOR_STORE_DIR / f"{doc_id}.faiss"
    chunks_path = VECTOR_STORE_DIR / f"{doc_id}.pkl"

    if not index_path.exists() or not chunks_path.exists():
        return ""   # vector store not built yet — caller falls back to full text

    index = faiss.read_index(str(index_path))
    with open(chunks_path, "rb") as f:
        chunks = pickle.load(f)

    # Embed the query
    from langchain_google_genai import GoogleGenerativeAIEmbeddings
    embedder = GoogleGenerativeAIEmbeddings(
        model="models/embedding-001",
        google_api_key=os.getenv("GEMINI_API_KEY"),
    )
    q_vec = np.array([embedder.embed_query(query)], dtype="float32")
    faiss.normalize_L2(q_vec)

    # Search
    actual_k    = min(top_k, len(chunks))
    scores, ids = index.search(q_vec, actual_k)

    retrieved = [chunks[i] for i in ids[0] if i < len(chunks)]
    print(f"[RAG] Retrieved {len(retrieved)} chunks for query: '{query[:60]}...'")

    return "\n\n---\n\n".join(retrieved)


def vector_store_exists(doc_id: int) -> bool:
    """Check if a vector store has already been built for this document."""
    return (VECTOR_STORE_DIR / f"{doc_id}.faiss").exists()
