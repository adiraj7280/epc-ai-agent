# 🏗️ Apex Intelligence: EPC Project Knowledge Agent

![Hackathon Theme](https://img.shields.io/badge/Theme-Industrial%20Intelligence-blue) ![Track](https://img.shields.io/badge/Track-Data%20Center%20EPC-orange) ![Tech](https://img.shields.io/badge/Tech-RAG%20%7C%20Agentic%20AI-success)

An AI-powered EPC Project Intelligence platform designed to eradicate information fragmentation in hyperscale data center construction. By unifying project specifications, RFIs, and vendor submittals into a living intelligence layer, Apex Intelligence acts as an **Automated Quality Compliance Agent**, catching critical non-conformances before they cause multi-million dollar schedule delays.

---

## 🛑 The Problem
67% of data center EPC projects in APAC experience schedule overruns exceeding 10%. A single Tier III/IV facility involves up to 40,000 equipment line items. Human engineers cannot manually cross-reference 500-page Master Specifications against daily vendor submittals and RFI logs without missing crucial, zero-tolerance metrics (e.g., flange alignments, acoustic ratings).

## 💡 Our Solution
We built a specialized **RAG-powered conversational layer** and a **1-Click Compliance Audit Engine**. 
Instead of reactive checking, engineers upload documents into a secure Vector Database. The AI agent proactively audits procurement orders against the master design standards, flagging critical risks immediately.

---

## ✨ Key Features
1. **Dynamic Document Vault:** Upload raw PDFs (Specs, RFIs, Submittals) which are automatically semantically chunked and embedded locally using `sentence-transformers`.
2. **Contextual RAG Chat:** Ask technical and contractual queries in natural language and receive answers in seconds, complete with exact document citations.
3. **1-Click Quality Compliance Audit:** Instantly cross-references all active documents to generate an Executive Audit Report, flagging *Critical Risks* (e.g., prohibited materials) and *Major Deviations*.

---

## 🏛️ System Architecture

```mermaid
graph TD
    classDef frontend fill:#3b82f6,stroke:#1d4ed8,stroke-width:2px,color:#fff
    classDef backend fill:#10b981,stroke:#047857,stroke-width:2px,color:#fff
    classDef ai fill:#8b5cf6,stroke:#6d28d9,stroke-width:2px,color:#fff
    classDef data fill:#f59e0b,stroke:#b45309,stroke-width:2px,color:#fff
    
    User(("👨‍💻 EPC Engineer"))

    subgraph "Client Tier"
        Dashboard["React / Vite Dashboard"]:::frontend
    end
    
    subgraph "Application Tier"
        API["FastAPI App Router"]:::backend
        PDF["PyPDF2 Extractor"]:::backend
        DB[("ChromaDB Vector Store")]:::data
    end
    
    subgraph "Inference Engine"
        LLM{"Groq / Llama-3.3-70B"}:::ai
    end

    User -->|Uploads Specs & RFIs| Dashboard
    User -->|Queries Compliance| Dashboard
    
    Dashboard <-->|HTTP POST| API
    API -->|Raw Document| PDF
    PDF -->|Semantic Chunks| DB
    
    API -->|Retrieves Top Chunks| DB
    API -->|Context + Query| LLM
    LLM -->|Synthesized Answer| API
```

---

## 🛠️ Tech Stack
* **Frontend:** React, Vite, Tailwind CSS, Lucide Icons
* **Backend:** Python, FastAPI, Uvicorn
* **Vector Database:** ChromaDB (Local persistent storage)
* **Embeddings:** `sentence-transformers` (all-MiniLM-L6-v2)
* **LLM Inference:** Groq API (Llama-3.3-70b-versatile)

---

## 🚀 How to Run Locally

### Prerequisites
* Node.js (v18+)
* Python 3.10+
* A free Groq API Key

### 1. Backend Setup
Navigate to the backend folder, set up your virtual environment, and start the server:
```bash
cd backend
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
```
Create a `.env` file in the `backend` folder and add your API key:
```env
GROK_API_KEY=gsk_your_groq_api_key_here
```
Run the FastAPI server:
```bash
python main.py
```

### 2. Frontend Setup
Open a new terminal, navigate to the frontend folder, and start the Vite dev server:
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173` in your browser.

---

## 🧪 Demo Scenario to Test
1. Run `python generate_pdfs.py` and `python create_extra_pdfs.py` in the backend folder to generate the 5 mock Tier III EPC documents.
2. Upload the 5 PDFs via the React dashboard.
3. Click the red **"Run Compliance Audit"** button.
4. Watch as the AI identifies that the contractor staged prohibited *flex joints* for the condenser water lines, preventing a massive Tier III compliance failure!
