from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.schemas import ProductRequest, ComparisonRequest
from app.services.gemini_service import analyze_product, compare_products


app = FastAPI(
    title="Shopping Guardian API",
    version="1.0.0"
)


app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/")
def root():
    return {
        "message": "Shopping Guardian API is running"
    }


@app.post("/analyze")
def analyze(product: ProductRequest):
    result = analyze_product(product)
    return result


@app.post("/compare")
def compare(comparison: ComparisonRequest):
    result = compare_products(comparison)
    return result
