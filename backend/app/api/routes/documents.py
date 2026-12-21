import uuid
from pathlib import Path
from fastapi import APIRouter, UploadFile, File, HTTPException
from app.services.rag_service import process_document, get_documents, delete_document, UPLOAD_DIR

router = APIRouter(prefix="/api/documents", tags=["Documents"])
ALLOWED_EXTENSIONS = {".pdf", ".docx", ".txt"}
MAX_BYTES = 20 * 1024 * 1024

@router.post("/upload")
def upload_document(file: UploadFile = File(...)):
    original_name = Path(file.filename or "").name
    extension = Path(original_name).suffix.lower()
    if extension not in ALLOWED_EXTENSIONS:
        raise HTTPException(status_code=400, detail="Only PDF, DOCX and TXT files are supported.")
    saved_path = UPLOAD_DIR / f"{uuid.uuid4()}{extension}"
    try:
        content = file.file.read(MAX_BYTES + 1)
        if not content:
            raise HTTPException(status_code=400, detail="The uploaded file is empty.")
        if len(content) > MAX_BYTES:
            raise HTTPException(status_code=413, detail="Maximum file size is 20 MB.")
        saved_path.write_bytes(content)
        result = process_document(saved_path, original_name)
        return {"message": "Document uploaded and processed successfully.", "document": result}
    except HTTPException:
        saved_path.unlink(missing_ok=True)
        raise
    except Exception as error:
        saved_path.unlink(missing_ok=True)
        raise HTTPException(status_code=500, detail=f"Document processing failed: {error}")

@router.get("/")
def list_documents():
    return {"documents": get_documents()}

@router.delete("/{document_id}")
def remove_document(document_id: str):
    try:
        return delete_document(document_id)
    except LookupError as error:
        raise HTTPException(status_code=404, detail=str(error))
    except Exception as error:
        raise HTTPException(status_code=500, detail=f"Could not delete document: {error}")
