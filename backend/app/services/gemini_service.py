import json
import os
from dotenv import load_dotenv
from google import genai
from google.genai import types

from app.schemas import ProductRequest, ComparisonRequest

load_dotenv(override=True)


def get_client() -> genai.Client:
    load_dotenv(override=True)
    api_key = os.getenv("GEMINI_API_KEY")
    return genai.Client(api_key=api_key)


def _generate_json(prompt: str) -> dict:
    client = get_client()
    models_to_try = ["gemini-3.6-flash", "gemini-2.5-flash", "gemini-flash-latest"]
    
    last_err = None
    for model_name in models_to_try:
        try:
            response = client.models.generate_content(
                model=model_name,
                contents=prompt,
                config=types.GenerateContentConfig(
                    response_mime_type="application/json"
                )
            )
            text = response.text.strip()
            if text.startswith("```json"):
                text = text[7:]
            if text.startswith("```"):
                text = text[3:]
            if text.endswith("```"):
                text = text[:-3]
            text = text.strip()
            return json.loads(text)
        except Exception as e:
            last_err = e
            continue
            
    raise last_err or Exception("Failed to generate content with Gemini")


def analyze_product(product: ProductRequest) -> dict:
    prompt = f"""
You are Shopping Guardian, an AI shopping advisor
designed specifically for students.


Analyze the following product.


Product name:
{product.name}


Price:
₹{product.price}


Rating:
{product.rating}/5


Number of reviews:
{product.review_count}


Description:
{product.description}


Reviews:
{product.reviews}


Evaluate:


1. Overall buying decision
2. Value for money
3. Risk
4. Suitability for students
5. Advantages
6. Disadvantages
7. Review quality
8. Final recommendation


Return ONLY valid JSON in this format:


{{
    "verdict": "BUY | CONSIDER | AVOID",
    "value_score": 0,
    "risk_score": 0,
    "student_score": 0,
    "summary": "...",
    "pros": ["...", "..."],
    "cons": ["...", "..."],
    "review_analysis": "...",
    "recommendation": "..."
}}


Scores must be integers from 0 to 100.
"""
    return _generate_json(prompt)


def compare_products(req: ComparisonRequest) -> dict:
    prompt = f"""
You are Shopping Guardian, an AI shopping advisor designed specifically for students.

Compare the following two products in detail for a student.

PRODUCT A:
Name: {req.product_a.name}
Price: ₹{req.product_a.price}
Rating: {req.product_a.rating}/5
Number of reviews: {req.product_a.review_count}
Description: {req.product_a.description}
Reviews: {req.product_a.reviews}

PRODUCT B:
Name: {req.product_b.name}
Price: ₹{req.product_b.price}
Rating: {req.product_b.rating}/5
Number of reviews: {req.product_b.review_count}
Description: {req.product_b.description}
Reviews: {req.product_b.reviews}

Evaluate and compare:
1. Overall winner
2. Category comparisons (Performance, Value, Display & Build, Student Suitability)
3. Target use cases for each product
4. Comprehensive final reasoning

Return ONLY valid JSON in this format:

{{
  "winner": "{req.product_a.name}",
  "product_a_score": 87,
  "product_b_score": 79,
  "best_for": {{
    "product_a": "Programming and college work",
    "product_b": "Gaming and media"
  }},
  "comparison": [
    {{
      "category": "Performance",
      "product_a": "Excellent for multitasking",
      "product_b": "Good GPU for gaming",
      "winner": "{req.product_a.name}"
    }},
    {{
      "category": "Value",
      "product_a": "Great specs per rupee",
      "product_b": "Slightly overpriced",
      "winner": "{req.product_a.name}"
    }}
  ],
  "final_reason": "Product A is the better choice for most students..."
}}

Scores must be integers from 0 to 100.
"""
    return _generate_json(prompt)
