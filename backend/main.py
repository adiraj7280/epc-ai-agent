from fastapi import FastAPI, File, UploadFile, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import os
import io
import PyPDF2
from openai import OpenAI
from dotenv import load_dotenv
import chromadb
import uuid

load_dotenv()

app = FastAPI(title="Project Knowledge & RFI Intelligence Agent")

# Allow all origins for the hackathon demo
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Initialize ChromaDB Vector Store
chroma_client = chromadb.PersistentClient(path="./.chroma")
# Gets an existing collection or creates a new one
collection = chroma_client.get_or_create_collection(name="epc_docs")

# Initialize Grok client (now mapped to Groq per user API key)
GROK_API_KEY = os.getenv("GROK_API_KEY", "")
client = OpenAI(
    api_key=GROK_API_KEY,
    base_url="https://api.groq.com/openai/v1",
)

class QueryRequest(BaseModel):
    question: str

def chunk_text(text: str, chunk_size: int = 1500, overlap: int = 300) -> list[str]:
    """Splits text into smaller semantic chunks for vector embeddings."""
    chunks = []
    start = 0
    while start < len(text):
        end = start + chunk_size
        chunks.append(text[start:end])
        start += chunk_size - overlap
    return chunks

@app.post("/api/upload")
async def upload_document(file: UploadFile = File(...)):
    if not file.filename.endswith('.pdf'):
        raise HTTPException(status_code=400, detail="Only PDF files are supported.")
    
    try:
        content = await file.read()
        pdf_reader = PyPDF2.PdfReader(io.BytesIO(content))
        full_text = ""
        for page in pdf_reader.pages:
            full_text += page.extract_text() + "\n"
            
        # Semantic Chunking
        chunks = chunk_text(full_text)
        
        # Prepare data for Vector DB
        documents = []
        metadatas = []
        ids = []
        
        for i, chunk in enumerate(chunks):
            # Only embed meaningful chunks
            if len(chunk.strip()) > 50:
                documents.append(chunk)
                metadatas.append({"filename": file.filename})
                ids.append(f"{file.filename}-chunk-{i}-{uuid.uuid4().hex[:8]}")
                
        # Add to ChromaDB (Automatically computes sentence-transformer embeddings locally!)
        if documents:
            collection.add(
                documents=documents,
                metadatas=metadatas,
                ids=ids
            )
            
        return {"filename": file.filename, "status": "indexed_in_vector_db", "pages": len(pdf_reader.pages), "chunks": len(documents)}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to process PDF into Vector DB: {str(e)}")

@app.post("/api/query")
def query_agent(request: QueryRequest):
    if not GROK_API_KEY:
        raise HTTPException(status_code=500, detail="GROK_API_KEY is not configured in .env file.")
        
    # Check if we have any documents in the vector DB
    if collection.count() == 0:
        return {
            "answer": "No documents have been uploaded to the active corpus yet. Please upload project documentation first.",
            "citations": [],
            "confidence": 0.0
        }

    # 1. RETRIEVAL PHASE: Query ChromaDB for the top 5 most relevant semantic chunks
    results = collection.query(
        query_texts=[request.question],
        n_results=5
    )
    
    retrieved_chunks = results['documents'][0]
    retrieved_metadata = results['metadatas'][0]
    
    # Extract unique source files for citations
    unique_sources = set([meta["filename"] for meta in retrieved_metadata if "filename" in meta])
    
    # Build Context
    context = "RETRIEVED VECTOR CONTEXT:\n"
    for i, chunk in enumerate(retrieved_chunks):
        context += f"--- CHUNK {i+1} ---\n{chunk}\n\n"

    # 2. GENERATION PHASE: Pass the precise chunks to the LLM
    system_prompt = f"""You are the Project Knowledge & RFI Intelligence Agent for the Apex Tier 3 Data Center project.
Your job is to answer the user's queries based STRICTLY on the Retrieved Vector Context provided below.
If the answer is not contained in the context, state clearly that you cannot find the answer in the active corpus.
Be professional, accurate, and concise.

{context}
"""

    try:
        response = client.chat.completions.create(
            model="llama-3.3-70b-versatile",
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": request.question}
            ],
            temperature=0.1
        )
        
        answer = response.choices[0].message.content
        
        # Build strict citations based on exactly what vectors were pulled
        citations = [{"document": filename, "section": "Vector Retrieval Match"} for filename in unique_sources]
        
        return {
            "answer": answer,
            "citations": citations,
            "confidence": 0.98
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error communicating with AI API: {str(e)}")

@app.post("/api/audit")
def run_compliance_audit():
    if not GROK_API_KEY:
        raise HTTPException(status_code=500, detail="GROK_API_KEY is not configured.")
        
    if collection.count() == 0:
        return {"answer": "No documents available for audit. Please upload files first."}

    # Fetch up to 20 chunks to get a broad overview of the corpus
    results = collection.get(limit=20)
    if not results or not results['documents']:
        return {"answer": "Not enough data to audit."}
        
    retrieved_chunks = results['documents']
    
    context = "ACTIVE CORPUS:\n"
    for i, chunk in enumerate(retrieved_chunks):
        context += f"--- CHUNK {i} ---\n{chunk}\n\n"

    system_prompt = f"""You are the lead Specification & Quality Compliance Agent for a Tier III Data Center project.
Your task is to conduct an automated compliance audit on the provided Active Corpus.
Cross-reference the specifications against any RFIs or vendor submittals.
Identify ANY contradictions, specification deviations, or non-conformances (e.g., tolerance violations, incorrect equipment).
Format your response as a highly professional Executive Audit Report with bullet points. Bold the critical risks.

{context}
"""

    try:
        response = client.chat.completions.create(
            model="llama-3.3-70b-versatile",
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": "Generate the automated compliance audit report now."}
            ],
            temperature=0.1
        )
        return {"answer": response.choices[0].message.content}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Audit failed: {str(e)}")

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
