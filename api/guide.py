"""Optional Gemini assistance. Neither hints nor image descriptions determine scores."""

import base64
import io
import os
from urllib.parse import quote

import httpx
from fastapi import HTTPException
from PIL import Image, ImageOps, UnidentifiedImageError

MIME_FORMAT = {"image/jpeg": "JPEG", "image/png": "PNG", "image/webp": "WEBP"}
MAX_IMAGE_BYTES = 4 * 1024 * 1024


def prepare_image(data: bytes, mime: str) -> bytes:
    try:
        with Image.open(io.BytesIO(data)) as source:
            if source.format != MIME_FORMAT.get(mime):
                raise HTTPException(415, "The file does not match the selected image format.")
            if source.width * source.height > 16_000_000:
                raise HTTPException(413, "Choose an image no larger than 16 megapixels.")
            image = ImageOps.exif_transpose(source).convert("RGB")
            image.thumbnail((1280, 1280))
            output = io.BytesIO()
            image.save(output, "JPEG", quality=84)
            return output.getvalue()
    except Image.DecompressionBombError as error:
        raise HTTPException(413, "Image dimensions are too large.") from error
    except (UnidentifiedImageError, OSError, ValueError) as error:
        raise HTTPException(422, "This image could not be decoded.") from error


class GuideUnavailable(Exception):
    pass


class Gemini:
    def __init__(self):
        self.key = os.getenv("GEMINI_API_KEY", "").strip()
        self.model = os.getenv("GEMINI_MODEL", "gemini-flash-latest")

    async def explain(self, prompt: str, image: bytes | None = None) -> str:
        parts: list[dict] = [{"text": prompt}]
        if image is not None:
            parts.append(
                {
                    "inlineData": {
                        "mimeType": "image/jpeg",
                        "data": base64.b64encode(image).decode("ascii"),
                    }
                }
            )
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{quote(self.model, safe='')}:generateContent"
        try:
            async with httpx.AsyncClient(timeout=25) as client:
                reply = await client.post(
                    url,
                    headers={"x-goog-api-key": self.key},
                    json={
                        "contents": [{"role": "user", "parts": parts}],
                        "generationConfig": {"temperature": 0.3},
                    },
                )
                reply.raise_for_status()
                content = reply.json()["candidates"][0]["content"]["parts"]
                text = " ".join(p.get("text", "") for p in content if not p.get("thought")).strip()
                if not text:
                    raise GuideUnavailable
                return text[:2400]
        except (httpx.HTTPError, KeyError, IndexError, TypeError, ValueError) as error:
            raise GuideUnavailable from error
